# SKPPOS — Business Requirements

## Production context
- The shop already has a physical server/computer intended for the real POS system.
- Current sales are manual.
- There is currently no structured product master, stock management, or user management.
- The development machine is separate from the production server; production PostgreSQL must not be tied to the development machine.

## User roles
Initial roles are intentionally limited to:
- ADMIN: full management access.
- CASHIER: sales/POS operations.

The schema may remain extensible for future roles, but the initial UI and authorization should focus on these two roles.

## Main UX
- The application opens directly to the Cashier/POS screen.
- Cashier should be able to start selling without navigating through an admin dashboard.
- A clearly visible Admin Login button is available from the POS screen.
- Admin authentication unlocks management functions.
- UI polish is secondary to functional completeness; prioritize business workflows first.

## Admin functions
- Product master and categories.
- Units and barcodes.
- Selling prices and cost prices.
- Opening stock / stock adjustments.
- Purchasing and suppliers.
- Sales history and returns/cancellations according to permissions.
- Reports.
- User management.
- Store/system settings.
- Backup/restore operations or access to the backup workflow.

## Cashier functions
- Search product.
- Scan barcode.
- Add/remove/change quantities in cart.
- Apply allowed discounts.
- Take payment.
- Complete sale and print/show receipt.
- View appropriate sales history.
- No access to protected administration functions.

## Initial data onboarding
- The shop currently has no structured stock database.
- Product data may be prepared/imported from Excel.
- Opening stock can be entered during initial setup.
- After go-live, confirmed sales automatically reduce stock and every stock change is recorded in the stock ledger.

## Production architecture
- Production server hosts SKPPOS and PostgreSQL.
- POS computers/tablets/phones connect to the application over LAN/Wi-Fi.
- Remote access, if enabled, must use HTTPS plus secure VPN/tunnel/authentication.
- PostgreSQL must never be exposed directly to the public Internet.
- Production database requires regular backups to separate storage.
