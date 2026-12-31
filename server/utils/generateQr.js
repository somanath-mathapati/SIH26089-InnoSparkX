const path = require('node:path');
const fs = require('node:fs');
const QRCode = require('qrcode');

async function generateStaticQr() {
  const outPath = path.resolve(__dirname, '../../client/src/assets/gig-services-qr.png');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const upiUri = 'upi://pay?pa=gigservices.coop@upi&pn=Gig%20Services%20Cooperative&cu=INR&tn=Cooperative%20Service%20Payment';
  await QRCode.toFile(outPath, upiUri, {
    type: 'png',
    width: 420,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#144D42',
      light: '#FFFFFF',
    },
  });

  console.log(`[qr] Generated static bundled UPI QR at ${outPath}`);
}

generateStaticQr().catch((err) => {
  console.error('[qr] Failed to generate QR:', err);
  process.exit(1);
});
