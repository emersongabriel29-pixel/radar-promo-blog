export function readLocalList(key: string): unknown[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(data)) return [];
    return data.filter(item => {
      if (key.includes('recent_searches')) return typeof item === 'string' && item.length <= 120;
      if (!item || typeof item !== 'object' || typeof item.id !== 'string') return false;
      if (key.includes('saved_v1')) return ['title', 'source', 'category', 'couponCode', 'imageUrl', 'affiliateUrl'].every(field => typeof item[field] === 'string') && Number.isFinite(item.currentPrice) && Number.isFinite(item.originalPrice) && Number.isFinite(item.discountPercent);
      if (key.includes('alerts')) return typeof item.term === 'string' && typeof item.store === 'string' && (item.maxPrice === null || Number.isFinite(item.maxPrice));
      if (key.includes('coupons')) return ['code', 'store', 'description', 'url'].every(field => typeof item[field] === 'string');
      return false;
    });
  } catch { return []; }
}
