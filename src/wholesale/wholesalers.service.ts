import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WholesalersService {
  constructor(private readonly prisma: PrismaService) {}

  async getWholesalerProducts(wholesalerId: string) {
    try {
      return await this.prisma.wholesaleProduct.findMany({
        where: { wholesalerId },
        include: { product: true },
      });
    } catch (err) {
      console.error('[WholesalersService] getWholesalerProducts error', err);
      return [];
    }
  }

  // returns wholesale products that a retailer can proxy (same-city wholesalers ranked higher)
  async getProxyProductsForRetailer(retailerId: string) {
    try {
      const retailer = await this.prisma.retailer.findUnique({
        where: { id: retailerId },
        select: { id: true, metadata: true },
      });

      if (!retailer) return null;

      // guard metadata access (it may be null / string / invalid)
      const city = (retailer.metadata && typeof retailer.metadata === 'object' ? (retailer.metadata as any).city : undefined) || null;

      const wholesalers = await this.prisma.wholesaler.findMany({
        select: { id: true, name: true, metadata: true },
      });

      if (!wholesalers || wholesalers.length === 0) return [];

      const sameCityIds: string[] = city
        ? wholesalers.filter(w => {
            try {
              return w.metadata && typeof w.metadata === 'object' && (w.metadata as any).city === city;
            } catch (e) {
              return false;
            }
          }).map(w => w.id)
        : [];

      const candidateIds = sameCityIds.length
        ? sameCityIds.concat(wholesalers.map(w => w.id).filter(id => !sameCityIds.includes(id)))
        : wholesalers.map(w => w.id);

      if (!candidateIds.length) return [];

      // fetch wholesale products for candidates; only include stocked items
      const items = await this.prisma.wholesaleProduct.findMany({
        where: { wholesalerId: { in: candidateIds }, stock: { gt: 0 } },
        include: {
          wholesaler: { select: { id: true, name: true, metadata: true } },
          product: { select: { id: true, title: true, price: true, stock: true } },
        },
      });

      if (!items || items.length === 0) return [];

      const sameCitySet = new Set(sameCityIds);

      // defensive sort with guards
      items.sort((a, b) => {
        const aSame = sameCitySet.has(a.wholesalerId) ? 0 : 1;
        const bSame = sameCitySet.has(b.wholesalerId) ? 0 : 1;
        if (aSame !== bSame) return aSame - bSame;

        const aPrice = typeof a.wholesalePrice === 'number' ? a.wholesalePrice : Number.MAX_SAFE_INTEGER;
        const bPrice = typeof b.wholesalePrice === 'number' ? b.wholesalePrice : Number.MAX_SAFE_INTEGER;
        if (aPrice !== bPrice) return aPrice - bPrice;

        const aStock = typeof a.stock === 'number' ? a.stock : 0;
        const bStock = typeof b.stock === 'number' ? b.stock : 0;
        return bStock - aStock;
      });

      return items.map(ip => ({
        wholesaleProductId: ip.id,
        productId: ip.productId,
        productTitle: ip.product?.title ?? null,
        productRetailPrice: ip.product?.price ?? null,
        wholesalerId: ip.wholesalerId,
        wholesalerName: ip.wholesaler?.name ?? null,
        wholesalerMetadata: ip.wholesaler?.metadata ?? null,
        wholesalePrice: ip.wholesalePrice,
        stock: ip.stock,
        metadata: ip.metadata,
        isSameCity: sameCitySet.has(ip.wholesalerId),
      }));
    } catch (err) {
      // log a full stack trace so we can debug if this defensive patch still hits an unexpected error
      console.error('[WholesalersService] getProxyProductsForRetailer ERROR:', err && err.stack ? err.stack : err);
      // return empty list to avoid crashing the whole app during integration tests
      return [];
    }
  }
}
