const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const dir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(dir, { recursive: true });
function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type), length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}
function make(name, size) {
  const pixels = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * (size * 4 + 1) + 1 + x * 4, nx = x / size, ny = y / size;
    const sun = (nx - .68) ** 2 + (ny - .3) ** 2 < .105 ** 2;
    const track = Math.abs(Math.sqrt(((nx - .5) / .38) ** 2 + ((ny - .79) / .27) ** 2) - 1) < .065 && ny < .8;
    const t = (nx + ny) / 2;
    const color = sun ? [255, 218, 112] : track ? [224, 250, 235] : [Math.round(28 - 13 * t), Math.round(145 - 53 * t), Math.round(111 - 33 * t)];
    pixels[i] = color[0]; pixels[i + 1] = color[1]; pixels[i + 2] = color[2]; pixels[i + 3] = 255;
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
  const file = path.join(dir, name); fs.writeFileSync(file, png);
  const saved = fs.readFileSync(file), width = saved.readUInt32BE(16), height = saved.readUInt32BE(20);
  if (width !== size || height !== size) throw new Error(`${name} 尺寸错误`);
  console.log(`${name}: ${width}x${height}`);
}
make('icon-192.png', 192); make('icon-512.png', 512); make('apple-touch-icon.png', 180);
