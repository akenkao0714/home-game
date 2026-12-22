// 角色圖取自第一版。
const HERO = (() => {
  "use strict";
  const gold = "#ffce60";
  const hero = { "#": "#171530", o: "#ec8220", y: gold, w: "#fff7c9", b: "#57343b",
    f: "#ffbc7b", r: "#ff3d34", d: "#9e2837", c: "#44d8d2", a: "#207f9e", s: "#4a4260" };
  const helmet = [
    ".....######...", "...##yyyyyy#..", "..#oywwyyyyy#.", "..#oywyyyyyy#.",
    "..#oyyyyyyyy#.", ".#ooooooooooo#", ".#yyyyyyyyyyy#"
  ];
  const face = ["..#bb#wwwwww#.", "..#bb#ww##ww#.", "..#bf#ww##ww#.", "...#bfffffff#."];
  const torso = ["..#rrrrrrrr#..", ".#odddddddd#..", ".#o#ccacccca#.", ".#b#ccacccca#.", "..##aa#aaaa#.."];
  const boots = ["...#ss##ss#...", "...#ss##ss#...", "..#bbb##bbb#..", "..##########.."];
  const stride = ["...#ss##ss#...", "..#ss####ss#..", ".#bb#....#bb#.", ".####....####."];
  const leap = ["..#sss###ss##.", "..#ss#..#bbb#.", ".#bb#...#####.", ".####........."];
  const back = ["..#bbbbbbbb#..", "..#bbbbbbbb#..", "..#bbbbbbbb#..", "...#bbbbbb#...",
    "..#rrrrrrrr#..", "..##oooooo##..", ".#c#bbbbbb#c#.", ".#c#ooyyoo#c#.", "..##bbbbbb##.."];

  return { hero, helmet, face, torso, boots, stride, leap, back };
})();
