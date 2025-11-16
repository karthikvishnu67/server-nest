import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type ListFilters = {
  categoryId?: string;
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  minQuantity?: number;
  maxQuantity?: number;
  inStock?: boolean;
  region?: string;
  availableBefore?: string; // ISO date
  availableAfter?: string;  // ISO date
  hasWholesale?: boolean;
  limit?: number;
  offset?: number;
  sort?: string; // price | price_desc | newest | oldest | popularity | availability
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  // smart listing with many filters and sorts
  async listProducts(filters: ListFilters) {
    const {
      categoryId,
      q,
      minPrice,
      maxPrice,
      minQuantity,
      maxQuantity,
      inStock,
      region,
      availableBefore,
      availableAfter,
      hasWholesale,
      limit = 20,
      offset = 0,
      sort,
    } = filters;

    const where: any = {};

    if (categoryId) where.categoryId = categoryId;

    if (q) {
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { metadata: { path: [], equals: null } } // harmless placeholder if metadata used else text search above covers
      ];
    }

    if (typeof minPrice === 'number' || typeof maxPrice === 'number') {
      where.price = {};
      if (typeof minPrice === 'number') where.price.gte = minPrice;
      if (typeof maxPrice === 'number') where.price.lte = maxPrice;
    }

    if (typeof minQuantity === 'number' || typeof maxQuantity === 'number') {
      where.stock = {};
      if (typeof minQuantity === 'number') where.stock.gte = minQuantity;
      if (typeof maxQuantity === 'number') where.stock.lte = maxQuantity;
    }

    if (inStock === true) {
      where.stock = { ...(where.stock || {}), gt: 0 };
    }

    if (region) where.region = region;

    if (availableBefore) {
      const d = new Date(availableBefore);
      if (!isNaN(d.getTime())) where.availableFrom = { ...(where.availableFrom || {}), lt: d };
    }
    if (availableAfter) {
      const d = new Date(availableAfter);
      if (!isNaN(d.getTime())) where.availableFrom = { ...(where.availableFrom || {}), gt: d };
    }

    // If user asks only products that have wholesale offers in stock,
    // we first find productIds that satisfy wholesale criteria and add to where.
    if (hasWholesale) {
      const wps = await this.prisma.wholesaleProduct.findMany({
        where: { stock: { gt: 0 } },
        select: { productId: true },
        distinct: ['productId'],
      });
      const productIds = wps.map(w => w.productId);
      if (productIds.length === 0) {
        // nothing matches -> return empty page
        return { items: [], total: 0, limit, offset };
      }
      where.id = { in: productIds };
    }

    // Build orderBy based on sort param
    let orderBy: any = { updatedAt: 'desc' };
    switch (sort) {
      case 'price':
        orderBy = { price: 'asc' };
        break;
      case 'price_desc':
        orderBy = { price: 'desc' };
        break;
      case 'newest':
        orderBy = { createdAt: 'desc' };
        break;
      case 'oldest':
        orderBy = { createdAt: 'asc' };
        break;
      case 'popularity':
        // handled by using _count.orderItems in query and then sorting in JS after fetch
        orderBy = { updatedAt: 'desc' };
        break;
      case 'availability':
        orderBy = { availableFrom: 'asc' };
        break;
      default:
        orderBy = { updatedAt: 'desc' };
    }

    // fetch items with _count.orderItems for popularity metric
    const items = await this.prisma.product.findMany({
      where,
      skip: offset,
      take: limit,
      orderBy,
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        stock: true,
        imageUrl: true,
        availableFrom: true,
        region: true,
        metadata: true,
        categoryId: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { orderItems: true } },
      },
    });

    // if user asked to sort by popularity, sort the fetched page in-memory by _count.orderItems desc
    if (sort === 'popularity') {
      items.sort((a, b) => (b._count?.orderItems || 0) - (a._count?.orderItems || 0));
    }

    // total count (respecting where)
    const total = await this.prisma.product.count({ where });
    // shape results (include popularity)
    const shaped = items.map(it => ({
      id: it.id,
      title: it.title,
      description: it.description,
      price: it.price,
      stock: it.stock,
      imageUrl: it.imageUrl,
      availableFrom: it.availableFrom,
      region: it.region,
      metadata: it.metadata,
      categoryId: it.categoryId,
      createdAt: it.createdAt,
      updatedAt: it.updatedAt,
      popularity: it._count?.orderItems || 0,
    }));

    return { items: shaped, total, limit, offset };
  }

  // get product details + offers (unchanged)
  async getProductDetails(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        stock: true,
        imageUrl: true,
        availableFrom: true,
        metadata: true,
        categoryId: true,
        region: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!product) return null;

    const wholesaleProducts = await this.prisma.wholesaleProduct.findMany({
      where: { productId },
      include: {
        wholesaler: { select: { id: true, name: true, metadata: true } },
      },
    });

    const offers = wholesaleProducts.map(wp => ({
      wholesaleProductId: wp.id,
      wholesalerId: wp.wholesalerId,
      wholesalerName: wp.wholesaler?.name ?? null,
      wholesalerMetadata: wp.wholesaler?.metadata ?? null,
      wholesalePrice: wp.wholesalePrice,
      stock: wp.stock,
      metadata: wp.metadata,
    }));

    return { ...product, offers };
  }

  // cheapest offer same as before
  async getCheapestOffer(productId: string) {
    const offers = await this.prisma.wholesaleProduct.findMany({
      where: { productId, stock: { gt: 0 } },
      include: { wholesaler: { select: { id: true, name: true, metadata: true } } },
    });

    if (!offers || offers.length === 0) return null;

    offers.sort((a, b) => {
      if (a.wholesalePrice !== b.wholesalePrice) return a.wholesalePrice - b.wholesalePrice;
      return b.stock - a.stock;
    });

    const best = offers[0];
    return {
      wholesaleProductId: best.id,
      wholesalerId: best.wholesalerId,
      wholesalerName: best.wholesaler?.name ?? null,
      wholesalerMetadata: best.wholesaler?.metadata ?? null,
      wholesalePrice: best.wholesalePrice,
      stock: best.stock,
      metadata: best.metadata,
    };
  }
}
