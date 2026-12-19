// The shop's receiving QR code, uploaded on the admin settings page
export const QR_FILE = "shop-qr.jpg";
// version busts the long-lived cache of /api/uploads
export const qrUrl = (version: number) => `/api/uploads/${QR_FILE}?v=${version}`;
