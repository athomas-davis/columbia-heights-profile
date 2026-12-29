/* The words every dashboard logo shares: the site's name, the city, then the dashboard.
 * T holds letter outlines, so no font is needed. c: { name, data, sub }. size: height of the dashboard's name. */
module.exports = function (T, type, c, size) {
  const put = (t, x, y, z, f) => `<path transform="translate(${x.toFixed(1)} ${y}) scale(${z / 100})" d="${T[t].d}" fill="${f}"/>`, N = 32, a = T['Columbia Heights'].w * N / 100;
  return { w: Math.max(a + T.Data.w * N / 100, T[type].w * size / 100),
    svg: put('Columbia Heights', 0, 31, N, c.name) + put('Data', a, 31, N, c.data) + put('Washington, D.C.', 1, 58, 23, c.name) + put(type, 0, 105, size, c.sub) };
};
