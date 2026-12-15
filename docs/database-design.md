# Database Design — ร้านวรรณสังฆภัณฑ์ POS

## Database

ใช้ PostgreSQL เป็น relational database หลัก เพราะระบบ POS ต้องใช้ transaction และความสัมพันธ์ของข้อมูลจำนวนมาก

## หลักการสำคัญ

- เงินใช้ `NUMERIC(14,2)` ไม่ใช้ floating point
- จำนวนสินค้าใช้ `NUMERIC(14,3)` เพื่อรองรับสินค้าเป็นชิ้น/โหล/ลัง และสินค้าที่อาจมีทศนิยม
- ห้ามแก้ stock แบบไม่มีประวัติ
- ทุกการเพิ่ม/ลด stock ต้องสร้าง `stock_movements`
- การขายและการตัด stock ต้องอยู่ใน database transaction เดียวกัน
- ใบขาย/ใบซื้อที่ยืนยันแล้วไม่ควรถูกลบ ให้ใช้ status/cancel และ audit log

## Entity หลัก

### users
ผู้ใช้งานระบบและ role เช่น ADMIN, MANAGER, CASHIER, STOCK

### categories
หมวดสินค้า เช่น ชุดสังฆทาน, ธูปเทียน, เครื่องใช้พระ, พระพุทธรูป

### units
หน่วยสินค้า เช่น ชิ้น, กล่อง, มัด, โหล, ลัง

### products
ข้อมูลสินค้า SKU, barcode, ชื่อ, หมวด, หน่วยหลัก, ราคาทุน, ราคาขาย, จุดเตือน stock

### product_barcodes
รองรับสินค้า 1 รายการมีหลาย barcode หรือ barcode ตามหน่วยขาย

### product_prices
รองรับราคาหลายระดับ เช่น retail, wholesale, temple

### suppliers
ผู้จำหน่ายสินค้า

### customers
ลูกค้าทั่วไป, ลูกค้าประจำ, วัด, โรงเรียน, หน่วยงาน

### sales / sale_items / payments
หัวบิล รายการขาย และการชำระเงิน

### purchases / purchase_items
ใบซื้อและรายการรับสินค้าเข้า

### stock_movements
Stock ledger สำหรับ purchase, sale, return, adjustment, damage และ opening balance

### audit_logs
ประวัติการเปลี่ยนแปลงที่สำคัญ

## Relationships

```text
categories 1 ─── N products
units      1 ─── N products
products   1 ─── N product_barcodes
products   1 ─── N product_prices
products   1 ─── N stock_movements
suppliers  1 ─── N purchases
purchases  1 ─── N purchase_items
products   1 ─── N purchase_items
customers  1 ─── N sales
sales      1 ─── N sale_items
products   1 ─── N sale_items
sales      1 ─── N payments
users      1 ─── N sales
users      1 ─── N purchases
users      1 ─── N audit_logs
```

## Remote access

Web application เปิดให้ client ภายในร้านผ่าน LAN/Wi-Fi ส่วนการเข้าจาก Internet ให้ผ่าน HTTPS + authentication + VPN/secure tunnel เท่านั้น ไม่ expose PostgreSQL port สู่ Internet โดยตรง

## Backup

ควรมี PostgreSQL backup อัตโนมัติอย่างน้อยวันละครั้ง และเก็บ backup แยกจากเครื่อง server เพื่อป้องกัน disk เสียหรือ ransomware
