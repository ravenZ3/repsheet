// Helpers for pixel art drawn in code: ordered dithering and a repeatable random number.
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const bayer = (x: number, y: number) => (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16
export const hash = (x: number, y: number) => { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; return ((n ^ (n >>> 16)) & 0xffff) / 65536 }
