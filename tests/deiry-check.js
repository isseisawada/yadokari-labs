// DEIRY の家具＋運搬諸経費の売価が、原価資料「家具・運搬売価検討②（数量別）」の組み合わせ別の合計と合うか確かめる
// 使い方：node tests/deiry-check.js（クラウドには接続しない）
const assert = require('assert');
const path = require('path');
const { chromium } = require('playwright');
const WANT = [ // [家具, 家具＋運搬諸経費の売価]
  [[], 0], [['dc6'], 304000], [['dc7'], 354000], [['dc8'], 619000], [['dc6','dc7'], 536000],
  [['dc6','dc8'], 801000], [['dc7','dc8'], 851000], [['dc6','dc7','dc8'], 1033000],
];
(async () => {
  const b = await chromium.launch();
  try {
    for (const file of ['quote_app.html', 'test.html']) {
      const p = await b.newPage();
      await p.route(/supabase\.co/, r => r.abort());
      await p.goto('file://' + path.join(__dirname, '../mitsumori', file), { waitUntil: 'domcontentloaded' });
      for (const [furniture, want] of WANT) for (const kitchen of [false, true]) for (const qty of [1, 2]) {
        const got = await p.evaluate(([ids, kitchen, qty]) => {
          state.deiry.modelQtys = { d1: qty };
          state.deiry.commonOpts = Object.fromEntries([...ids, ...(kitchen ? ['dc3'] : [])].map(i => [i, true]));
          return collectLines().find(s => s.key === 'deiry').lines
            .filter(l => /カップボード|ソファ|ベッド|運搬諸経費/.test(l.name)).reduce((n, l) => n + l.val, 0);
        }, [furniture, kitchen, qty]);
        assert.strictEqual(got, want * qty, `${file} ${furniture} キッチン${kitchen} ${qty}台`);
      }
      await p.close();
    }
    console.log('OK：2ファイル × 家具8通り × キッチン有無 × 1・2台');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
