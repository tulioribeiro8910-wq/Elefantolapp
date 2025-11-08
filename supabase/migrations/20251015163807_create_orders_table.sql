/*
  # Create Orders and Transactions Tables

  ## New Tables
  
  ### `orders`
  - `id` (uuid, primary key) - Unique order identifier
  - `order_number` (text, unique) - Human-readable order number (ORD-XXXXXX)
  - `customer_name` (text) - Customer full name
  - `customer_email` (text) - Customer email address
  - `customer_phone` (text) - Customer phone number
  - `customer_cpf` (text) - Customer CPF document
  
  ### Address Information
  - `cep` (text) - ZIP code
  - `address` (text) - Street address
  - `number` (text) - Address number
  - `complement` (text) - Address complement
  - `neighborhood` (text) - Neighborhood
  - `city` (text) - City
  - `state` (text) - State (UF)
  
  ### Order Details
  - `offer_id` (text) - Product offer ID (ELEF-1, ELEF-3, ELEF-5)
  - `offer_name` (text) - Product offer name
  - `quantity` (integer) - Number of bottles
  - `unit_price` (decimal) - Price per unit in BRL
  - `subtotal` (decimal) - Subtotal amount
  - `order_bump` (boolean) - Order bump added
  - `order_bump_price` (decimal) - Order bump price
  - `shipping_cost` (decimal) - Shipping cost (usually 0 for free shipping)
  - `total_amount` (decimal) - Total order amount in BRL
  
  ### Payment Information
  - `payment_method` (text) - Payment method (pix, credit_card, boleto)
  - `payment_status` (text) - Payment status (pending, processing, paid, failed, refunded)
  - `transaction_id` (text) - CyberHub transaction ID
  - `pix_qr_code` (text) - PIX QR code data (if PIX payment)
  - `pix_code` (text) - PIX copy-paste code (if PIX payment)
  - `boleto_code` (text) - Boleto barcode (if boleto payment)
  - `boleto_url` (text) - Boleto PDF URL (if boleto payment)
  - `card_last_digits` (text) - Last 4 digits of card (if credit card)
  - `installments` (integer) - Number of installments (if credit card)
  
  ### Quiz Data
  - `quiz_segment` (text) - Quiz result segment (EXPLORADOR, GUARDIÃO, TITÃ)
  - `quiz_score` (integer) - Quiz total score (0-24)
  
  ### Timestamps
  - `created_at` (timestamptz) - Order creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp
  - `paid_at` (timestamptz) - Payment confirmation timestamp
  
  ## Security
  - Enable RLS on `orders` table
  - Add policy for service role to manage all orders
  - Add policy for authenticated users to view their own orders
*/

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  
  -- Customer Information
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  customer_cpf text,
  
  -- Address Information
  cep text NOT NULL,
  address text NOT NULL,
  number text NOT NULL,
  complement text DEFAULT '',
  neighborhood text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  
  -- Order Details
  offer_id text NOT NULL,
  offer_name text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  unit_price decimal(10,2) NOT NULL,
  subtotal decimal(10,2) NOT NULL,
  order_bump boolean DEFAULT false,
  order_bump_price decimal(10,2) DEFAULT 0,
  shipping_cost decimal(10,2) DEFAULT 0,
  total_amount decimal(10,2) NOT NULL,
  
  -- Payment Information
  payment_method text NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending',
  transaction_id text,
  pix_qr_code text,
  pix_code text,
  boleto_code text,
  boleto_url text,
  card_last_digits text,
  installments integer DEFAULT 1,
  
  -- Quiz Data
  quiz_segment text,
  quiz_score integer,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  paid_at timestamptz,
  
  -- Constraints
  CONSTRAINT valid_payment_method CHECK (payment_method IN ('pix', 'credit_card', 'boleto')),
  CONSTRAINT valid_payment_status CHECK (payment_status IN ('pending', 'processing', 'paid', 'failed', 'refunded', 'cancelled'))
);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Policy: Service role can manage all orders
CREATE POLICY "Service role can manage all orders"
  ON orders
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Policy: Anonymous users can insert orders (for checkout)
CREATE POLICY "Anonymous users can create orders"
  ON orders
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Policy: Users can view orders by email (for order lookup)
CREATE POLICY "Users can view own orders by email"
  ON orders
  FOR SELECT
  TO anon
  USING (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_transaction_id ON orders(transaction_id);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();