# Architecture — ร้านวรรณสังฆภัณฑ์ POS

## เป้าหมาย

ระบบไม่ขายออนไลน์ แต่เป็นระบบจัดการร้านและ POS ที่รันบน Server ภายในร้าน รองรับ Computer, Tablet และ Phone ผ่าน Browser

## Network

```text
Internet
   |
HTTPS + VPN / Secure Tunnel
   |
Local Server
   |- Web App
   |- API
   `- PostgreSQL
   |
LAN / Wi-Fi
   |- Computer
   |- Tablet
   `- Phone
```

## หลักการ

1. Database อยู่ภายในร้าน
2. Client ภายในร้านใช้งานผ่าน LAN/Wi-Fi แม้ Internet ล่ม
3. Remote Internet ใช้ secure tunnel/VPN และ authentication
4. ไม่เปิด PostgreSQL port ออก Internet
5. Backup database ออกจากเครื่อง Server อย่างสม่ำเสมอ
6. UI เป็น responsive และรองรับ PWA ในระยะต่อไป
7. POS transaction ต้อง atomic: บันทึกขาย + payment + stock movement สำเร็จพร้อมกัน

## Development order

Phase 1: Project foundation + PostgreSQL + Prisma
Phase 2: Products / Categories / Units / Barcodes
Phase 3: Inventory / Stock Ledger
Phase 4: Sales / POS
Phase 5: Purchasing / Suppliers
Phase 6: Customers / Receivables
Phase 7: Reports / Dashboard
Phase 8: Authentication / Roles / Audit
Phase 9: Backup + Remote access + PWA/offline enhancement
