-- Tulio's prices are in taka. The columns keep their names (…_cents) and now hold paisa.
-- Amounts so far were US cents; they become taka at 100 taka to the dollar, a round rate for demo
-- prices, so $45 turns into 4,500 taka.
UPDATE "artworks" SET "price_from_cents" = "price_from_cents" * 100;
UPDATE "listings" SET "price_cents" = "price_cents" * 100, "shipping_cents" = "shipping_cents" * 100;
UPDATE "orders" SET "subtotal_cents" = "subtotal_cents" * 100, "discount_cents" = "discount_cents" * 100, "shipping_cents" = "shipping_cents" * 100, "total_cents" = "total_cents" * 100, "platform_fee_cents" = "platform_fee_cents" * 100, "buyer_fee_cents" = "buyer_fee_cents" * 100, "payment_fee_cents" = "payment_fee_cents" * 100, "refund_cents" = "refund_cents" * 100;
UPDATE "order_items" SET "unit_price_cents" = "unit_price_cents" * 100;
UPDATE "payouts" SET "amount_cents" = "amount_cents" * 100, "fee_cents" = "fee_cents" * 100;
UPDATE "commission_packages" SET "price_cents" = "price_cents" * 100;
UPDATE "commissions" SET "budget_cents" = "budget_cents" * 100, "starting_price_cents" = "starting_price_cents" * 100, "quote_cents" = "quote_cents" * 100, "refund_cents" = "refund_cents" * 100, "paid_cents" = "paid_cents" * 100, "buyer_fee_cents" = "buyer_fee_cents" * 100, "platform_fee_cents" = "platform_fee_cents" * 100, "payment_fee_cents" = "payment_fee_cents" * 100, "deposit_cents" = "deposit_cents" * 100, "balance_cents" = "balance_cents" * 100;
UPDATE "disputes" SET "refund_cents" = "refund_cents" * 100;
UPDATE "pricing" SET "monthly_cents" = "monthly_cents" * 100, "artwork_day_cents" = "artwork_day_cents" * 100, "profile_day_cents" = "profile_day_cents" * 100, "job_day_cents" = "job_day_cents" * 100, "ad_day_cents" = "ad_day_cents" * 100;
UPDATE "plan_payments" SET "amount_cents" = "amount_cents" * 100;
UPDATE "credit_packs" SET "price_cents" = "price_cents" * 100;
UPDATE "credit_entries" SET "amount_cents" = "amount_cents" * 100;
UPDATE "job_posts" SET "budget_min_cents" = "budget_min_cents" * 100, "budget_max_cents" = "budget_max_cents" * 100;
UPDATE "job_applications" SET "price_cents" = "price_cents" * 100;
UPDATE "promotions" SET "total_cents" = "total_cents" * 100, "refund_cents" = "refund_cents" * 100;
