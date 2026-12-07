const sharp = require("sharp");
const fs = require("fs");

fs.mkdirSync("public/icons", { recursive: true });

const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="512" height="512"
     viewBox="0 0 512 512">

  <rect width="512" height="512"
        rx="100" fill="#4f46e5"/>

  <rect x="105" y="115"
        width="245" height="170"
        rx="42" fill="white"/>

  <path d="M145 260 L125 325 L215 275"
        fill="white"/>

  <rect x="225" y="230"
        width="180" height="125"
        rx="35" fill="#c7d2fe"/>

  <path d="M350 335 L390 395 L310 345"
        fill="#c7d2fe"/>

  <circle cx="170" cy="200"
          r="13" fill="#4f46e5"/>

  <circle cx="225" cy="200"
          r="13" fill="#4f46e5"/>

  <circle cx="280" cy="200"
          r="13" fill="#4f46e5"/>
</svg>
`;

async function generate() {
  for (const size of [192, 512]) {
    await sharp(Buffer.from(svg))
      .resize(size, size)
      .png()
      .toFile(`public/icons/icon-${size}.png`);
  }

  console.log("ConnectHub icons generated");
}

generate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});