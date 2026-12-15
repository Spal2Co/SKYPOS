# ร้านวรรณสังฆภัณฑ์ POS

ระบบ POS และบริหารร้านค้าสังฆภัณฑ์แบบ Local-first สำหรับ Computer, Tablet และ Mobile

## Architecture

- Web application แบบ Responsive/PWA
- Local server ภายในร้าน
- PostgreSQL เป็นฐานข้อมูลหลัก
- เข้าถึงผ่าน LAN/Wi-Fi ภายในร้าน
- Remote access ผ่าน HTTPS/VPN หรือ secure tunnel โดยไม่เปิด PostgreSQL ออก Internet
- ไม่ใช่ระบบขายออนไลน์

## Core modules

1. Dashboard
2. POS / Sales
3. Products
4. Categories / Units / Barcodes
5. Inventory / Stock Ledger
6. Purchasing / Suppliers
7. Customers / Receivables
8. Reports
9. Users / Roles / Audit Log
10. Settings / Backup

## Initial database design

ดู `docs/database-design.md`
