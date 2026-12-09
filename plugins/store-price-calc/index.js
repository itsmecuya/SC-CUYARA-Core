export default function initPlugin(api) {
  api.registerCommand('hitung', (ctx) => {
    const parts = String(ctx.argsText || '').trim().split(/\s+/).filter(Boolean);
    const price = Number((parts[0] || '').replace(/[^0-9.]/g, ''));
    const disc = Number((parts[1] || '0').replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(disc) || disc < 0 || disc > 100) {
      return 'Format: #hitung <harga> <diskon_persen> (contoh: #hitung 150000 10)';
    }
    const cut = Math.round((price * disc) / 100);
    const finalPrice = price - cut;
    return `Harga Awal: Rp ${price.toLocaleString('id-ID')}\nDiskon ${disc}%: -Rp ${cut.toLocaleString('id-ID')}\nTotal Akhir: Rp ${finalPrice.toLocaleString('id-ID')}`;
  });
}
