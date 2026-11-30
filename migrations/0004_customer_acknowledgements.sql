-- Additive upgrade: do not backfill or send receipts for historical paid orders.
ALTER TABLE asal_notification_outbox ADD COLUMN provider_message_id TEXT;
DROP TRIGGER IF EXISTS asal_paid_outbox;
CREATE TRIGGER asal_paid_outbox AFTER UPDATE OF status ON asal_orders
WHEN NEW.status='paid' AND OLD.status='pending' AND NEW.order_kind='standard'
BEGIN
  INSERT INTO asal_notification_outbox(id,order_id,kind)
    VALUES(NEW.id,NEW.id,'seller_order_paid') ON CONFLICT DO NOTHING;
  INSERT INTO asal_notification_outbox(id,order_id,kind)
    VALUES(lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-4'||substr(lower(hex(randomblob(2))),2)||'-a'||substr(lower(hex(randomblob(2))),2)||'-'||lower(hex(randomblob(6))),
      NEW.id,'customer_order_paid') ON CONFLICT DO NOTHING;
END;
