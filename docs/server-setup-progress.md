# SKPPOS — ขั้นตอนที่ทำสำเร็จและขั้นตอนสำหรับเครื่อง Server

อัปเดต: 2026-09-05
โปรเจกต์: `E:\backup\github\SKPPOS`

## สถานะปัจจุบัน

ตัวโปรแกรมฝั่ง Development ถูกวางโครงสร้างและพัฒนาไปแล้วหลายส่วน และ `next build` ผ่านแล้ว

> สำคัญ: เครื่อง Development ที่ใช้ทำงานอยู่ตอนนี้ยังไม่มี PostgreSQL ที่ `localhost:5432` จึงยังไม่สามารถ migrate/push schema และทดสอบข้อมูลจริงกับ DB ได้ การ migrate บนเครื่อง Server ต้องทำหลังติดตั้ง PostgreSQL และสร้างฐานข้อมูลแล้ว

## สิ่งที่ทำเสร็จแล้ว

### 1. Project foundation
- Next.js + TypeScript
- Prisma ORM
- PostgreSQL datasource
- Zod สำหรับ validation ใน API ที่เกี่ยวข้อง
- Tailwind/CSS สำหรับหน้าจอ POS/Admin
- โครงสร้าง API และ Admin routes

### 2. Database schema
Prisma schema ครอบคลุม:
- User / Role: `ADMIN`, `MANAGER`, `CASHIER`, `STOCK`
- Category
- Unit
- Product
- ProductBarcode
- ProductPrice
- Supplier
- Customer
- Sale / SaleItem
- Payment
- Purchase / PurchaseItem
- StockMovement
- ReceivablePayment
- AuditLog

มี relation สำหรับ Customer/Receivable และ Sale/ReceivablePayment แล้ว

คำสั่งตรวจ schema ที่ผ่าน:
```powershell
npx.cmd prisma validate
npx.cmd prisma generate
```

### 3. Product management
มี API และหน้า Admin สำหรับ:
- เพิ่มสินค้า
- แก้ไขสินค้า
- เปิด/ปิดการใช้งานสินค้า
- SKU
- ชื่อสินค้า
- หมวดหมู่
- หน่วย
- ราคาทุน
- ราคาขาย
- ราคาขั้นต่ำ
- จุดสั่งซื้อ/สต๊อกขั้นต่ำ
- Barcode

Routes:
- `/admin/products`
- `/api/products`
- `/api/products/[id]`
- `/api/categories`
- `/api/units`

### 4. Stock / Inventory
มีระบบ Stock Ledger แล้ว
- รับสินค้าเข้า
- ขายออก
- รับคืนจากการขาย
- คืนสินค้าให้ supplier
- ปรับสต๊อก
- สินค้าเสียหาย
- เก็บยอดก่อน/หลังการเปลี่ยนแปลง

Routes:
- `/admin/stock`
- `/api/stock`

> ก่อน Production ควรทดสอบ adjustment และสิทธิ์ผู้ใช้กับ stock อีกครั้ง

### 5. Purchasing / Supplier
มี:
- Supplier API
- หน้า Admin รับสินค้าเข้า
- เพิ่ม supplier แบบรวดเร็ว
- เพิ่มรายการสินค้าในใบรับสินค้า
- คำนวณ subtotal/discount/total
- เพิ่ม stock อัตโนมัติเมื่อรับสินค้า
- บันทึก StockMovement ประเภท `PURCHASE`
- อัปเดต costPrice เป็นต้นทุนล่าสุด

Routes:
- `/admin/purchases`
- `/api/suppliers`
- `/api/purchases`

### 6. Sales / POS backend
มี:
- Sales API
- ตรวจ stock ก่อนขาย
- รวมรายการสินค้าซ้ำ
- สร้างเลขที่ใบเสร็จ
- สร้าง Sale/SaleItem/Payment
- ตัด stock อัตโนมัติ
- สร้าง StockMovement ประเภท `SALE`
- ประวัติการขาย
- คืนสินค้า

Routes:
- `/api/sales`
- `/api/sales/return`
- `/admin/sales`

### 7. Customer / Receivable
มี:
- Customer API
- หน้า `/admin/customers`
- รหัสลูกค้า / ชื่อ / โทรศัพท์ / ที่อยู่ / Tax ID
- Credit limit
- คำนวณยอดค้างจากยอดขายและการรับชำระ
- API รับชำระหนี้
- Prisma model `ReceivablePayment`

Routes:
- `/admin/customers`
- `/api/customers`
- `/api/customers/payments`

### 8. Reports
มี API และหน้า Reports สำหรับข้อมูลจากระบบจริง เช่น:
- ยอดขายวันนี้
- ยอดขายเดือนนี้
- จำนวนบิล
- จำนวนสินค้า
- จำนวนลูกค้า
- สินค้าใกล้หมด
- รายการขายล่าสุด

Routes:
- `/admin/reports`
- `/api/reports`

### 9. Authentication เบื้องต้น
มี:
- `/admin/login`
- `/api/auth/login`
- `/api/auth/logout`
- Proxy ป้องกัน `/admin`

ปัจจุบันเป็น authentication แบบชั่วคราวสำหรับ development และยังควรเปลี่ยนเป็น DB-backed authentication + password hashing + session ที่ผูกกับ User ก่อน Production

### 10. Build verification
ล่าสุด `next build` ผ่านแล้ว และมี routes หลักครบ รวมถึง:
- `/`
- `/admin`
- `/admin/customers`
- `/admin/login`
- `/admin/products`
- `/admin/purchases`
- `/admin/reports`
- `/admin/sales`
- `/admin/stock`
- `/admin/users`
- API auth/categories/customers/products/reports/sales/stock/units ฯลฯ

## สิ่งที่ต้องทำต่อบนเครื่อง Development ก่อน Production

แม้ build จะผ่าน แต่ยังมีงานสำคัญที่ต้องเก็บ:

1. เชื่อม POS `/` ให้ใช้สินค้าและ stock จาก API/DB จริง แทน demo data ที่ยังเหลืออยู่ในหน้าหลัก
2. ทำ payment method ให้ครบ เช่น CASH / TRANSFER / QR / CARD / CREDIT ตาม schema
3. ทำ credit sale และ receivable flow ให้สมบูรณ์ end-to-end
4. เปลี่ยน authentication จาก temporary env credentials เป็น User ใน PostgreSQL และ password hashing ที่ปลอดภัย
5. ผูก user ที่ทำรายการกับ transaction จริง แทนการเลือก active user แบบ fallback
6. ทำ role/permission สำหรับ Admin/Cashier/Stock ให้ครบ
7. เพิ่ม/ตรวจ AuditLog ในรายการสำคัญ
8. ทดสอบการคืนสินค้าและยอดเงินคืนให้ครบ
9. ตรวจ Product edit ให้ค่าต้นทุน/ขั้นต่ำ/reorder point ไม่หายตอนแก้ไข
10. ทดสอบ backup/restore
11. ทำ end-to-end test กับ PostgreSQL จริง

## สิ่งที่ต้องติดตั้ง/เตรียมบนเครื่อง Server ร้าน

### A. PostgreSQL
ใช่ — **สิ่งหลักที่เครื่อง Server ยังไม่มีและต้องติดตั้งคือ PostgreSQL** แต่ไม่ใช่สิ่งเดียวที่ต้องทำทั้งหมด

หลังติดตั้ง PostgreSQL ต้องทำต่อ:

1. สร้าง database สำหรับ SKPPOS
2. สร้าง database user สำหรับ application
3. ตั้ง password ที่ปลอดภัย
4. ตั้งค่า `DATABASE_URL` ใน `.env` ของ SKPPOS ให้ชี้ไป PostgreSQL บน Server
5. เปิด PostgreSQL ให้เข้าถึงจากเครื่อง POS ภายใน LAN เท่าที่จำเป็น
6. **ห้ามเปิด PostgreSQL port 5432 ออก Internet โดยตรง**
7. นำ schema ขึ้น DB ด้วย Prisma (`prisma migrate deploy` เมื่อมี migration หรือวิธี deploy schema ที่เลือกใช้)
8. รัน seed เฉพาะข้อมูลเริ่มต้นที่ต้องการ
9. ตั้ง backup PostgreSQL อัตโนมัติและเก็บ backup ไว้นอกเครื่อง Server ด้วย
10. ติดตั้ง/รัน SKPPOS บน Server
11. ให้เครื่อง POS ในร้านเข้า SKPPOS ผ่าน LAN
12. ทดสอบจากเครื่องลูกข่ายจริง

## คำสั่งเมื่อไปถึง Server

เข้าโฟลเดอร์โปรเจกต์:
```powershell
cd E:\backup\github\SKPPOS
```

ตรวจ environment:
```powershell
Get-Content .env
```

ตรวจ Prisma:
```powershell
npx.cmd prisma validate
npx.cmd prisma generate
```

ถ้ามี migration ที่สร้างไว้แล้ว:
```powershell
npx.cmd prisma migrate deploy
```

ถ้ายังไม่มี migration และเป็นการตั้ง DB ครั้งแรก ต้องสร้าง/deploy schema ตามวิธีที่เลือกหลังตรวจ schema และ backup strategy ให้เรียบร้อย

Seed ข้อมูลเริ่มต้นเมื่อพร้อม:
```powershell
npm run seed
```

Build:
```powershell
npm run build
```

Run production:
```powershell
npm run start
```

## สิ่งที่ไม่ควรทำ

- ไม่ต้องติดตั้ง PostgreSQL บนเครื่อง Development เพียงเพื่อให้เครื่อง Dev กลายเป็น Production
- ไม่ต้องเปิด port 5432 ให้ Internet
- ไม่ควรเอา `.env` production ไปเก็บใน Git
- ไม่ควรใช้ password development (`admin1234`) บน Server จริง
- ก่อนใช้งานจริงต้องเปลี่ยน authentication จากระบบ temporary เป็นระบบ User/Password ที่ปลอดภัย

## สรุป

**สถานะ ณ 2026-09-05:** โครงสร้างโปรแกรม, API, Prisma schema, Admin modules, stock/purchase/sales/customer/report และ build ถูกทำไว้แล้ว

**ยังไม่ใช่สถานะพร้อมติดตั้งใช้งานจริงทันที** เพราะต้องมี PostgreSQL บน Server และต้องเก็บงาน production-critical ข้างต้น โดยเฉพาะ POS ที่ต้องใช้ DB จริง, authentication/permissions, credit flow และ backup/restore

ดังนั้นเมื่อย้ายไปเครื่อง Server ให้คิดเป็น 2 ส่วน:

- **ติดตั้ง PostgreSQL + ตั้งค่า Database** ← ขั้นตอนโครงสร้าง Server หลักที่ยังขาด
- **ทำ production hardening/testing ของ SKPPOS** ← งาน software ที่ยังต้องทำให้เสร็จก่อนเปิดร้านจริง
