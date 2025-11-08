const CYBERHUB_API_URL = 'https://api.cyberhubpagamentos.com/v1/transactions';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://zglswydxqaxaqggrpkye.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpnbHN3eWR4cWF4YXFnZ3Jwa3llIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA1NDMyOTAsImV4cCI6MjA3NjExOTI5MH0.2D8Cfucy8_IWV36Y7q69aOjGHpesVd8ICCv4hiGg5Mg';
const CYBERHUB_PUBLIC_KEY = import.meta.env.VITE_CYBERHUB_PUBLIC_KEY || 'pk_r36LQP7XtAUJ4TdDTnsBndUJx2ImgwM_7AYEBGMJNL6Di7-c';
const CYBERHUB_SECRET_KEY = import.meta.env.VITE_CYBERHUB_SECRET_KEY || 'sk_ve7CTPyhPL__775mtet0lJQTY4gTS00nX6WZU_ThtnYzoPPg';

class PaymentIntegration {
  constructor() {
    this.supabase = null;
    this.initSupabase();
  }

  initSupabase() {
    if (typeof window.supabase !== 'undefined') {
      this.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
  }

  getAuthHeader() {
    const credentials = btoa(`${CYBERHUB_PUBLIC_KEY}:${CYBERHUB_SECRET_KEY}`);
    return `Basic ${credentials}`;
  }

  generateOrderNumber() {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `ORD-${timestamp}${random}`;
  }

  async createOrder(orderData) {
    try {
      if (!this.supabase) {
        throw new Error('Supabase not initialized');
      }

      const orderNumber = this.generateOrderNumber();

      const { data, error } = await this.supabase
        .from('orders')
        .insert([{
          order_number: orderNumber,
          customer_name: orderData.customerName,
          customer_email: orderData.customerEmail,
          customer_phone: orderData.customerPhone,
          customer_cpf: orderData.customerCpf || null,
          cep: orderData.cep,
          address: orderData.address,
          number: orderData.number,
          complement: orderData.complement || '',
          neighborhood: orderData.neighborhood,
          city: orderData.city,
          state: orderData.state,
          offer_id: orderData.offerId,
          offer_name: orderData.offerName,
          quantity: orderData.quantity,
          unit_price: orderData.unitPrice,
          subtotal: orderData.subtotal,
          order_bump: orderData.orderBump,
          order_bump_price: orderData.orderBumpPrice,
          shipping_cost: orderData.shippingCost || 0,
          total_amount: orderData.totalAmount,
          payment_method: orderData.paymentMethod,
          payment_status: 'pending',
          quiz_segment: orderData.quizSegment || null,
          quiz_score: orderData.quizScore || null
        }])
        .select()
        .single();

      if (error) {
        console.error('Error creating order:', error);
        throw new Error('Erro ao criar pedido no banco de dados');
      }

      return data;
    } catch (error) {
      console.error('Create order error:', error);
      throw error;
    }
  }

  async updateOrderPayment(orderId, paymentData) {
    try {
      if (!this.supabase) {
        throw new Error('Supabase not initialized');
      }

      const updateData = {
        transaction_id: paymentData.transactionId,
        payment_status: paymentData.status,
        updated_at: new Date().toISOString()
      };

      if (paymentData.pixQrCode) updateData.pix_qr_code = paymentData.pixQrCode;
      if (paymentData.pixCode) updateData.pix_code = paymentData.pixCode;
      if (paymentData.boletoCode) updateData.boleto_code = paymentData.boletoCode;
      if (paymentData.boletoUrl) updateData.boleto_url = paymentData.boletoUrl;
      if (paymentData.cardLastDigits) updateData.card_last_digits = paymentData.cardLastDigits;
      if (paymentData.installments) updateData.installments = paymentData.installments;
      if (paymentData.status === 'paid') updateData.paid_at = new Date().toISOString();

      const { data, error } = await this.supabase
        .from('orders')
        .update(updateData)
        .eq('id', orderId)
        .select()
        .single();

      if (error) {
        console.error('Error updating order:', error);
        throw new Error('Erro ao atualizar pedido');
      }

      return data;
    } catch (error) {
      console.error('Update order error:', error);
      throw error;
    }
  }

  async processPixPayment(orderData) {
    try {
      const order = await this.createOrder({
        ...orderData,
        paymentMethod: 'pix'
      });

      const payload = {
        amount: Math.round(orderData.totalAmount * 100),
        paymentMethod: 'pix',
        customer: {
          name: orderData.customerName,
          email: orderData.customerEmail,
          phone: orderData.customerPhone,
          document: orderData.customerCpf || ''
        },
        metadata: {
          order_id: order.id,
          order_number: order.order_number
        }
      };

      const response = await fetch(CYBERHUB_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': this.getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Erro ao processar pagamento PIX');
      }

      const data = await response.json();

      await this.updateOrderPayment(order.id, {
        transactionId: data.id || data.transaction_id,
        status: 'processing',
        pixQrCode: data.qr_code || data.qrCode || data.pix_qr_code,
        pixCode: data.qr_code_text || data.qrCodeText || data.pix_code || data.code
      });

      return {
        success: true,
        order,
        transaction: data,
        qrCode: data.qr_code || data.qrCode || data.pix_qr_code,
        qrCodeText: data.qr_code_text || data.qrCodeText || data.pix_code || data.code
      };
    } catch (error) {
      console.error('PIX payment error:', error);
      throw error;
    }
  }

  async processCreditCardPayment(orderData, cardData) {
    try {
      const order = await this.createOrder({
        ...orderData,
        paymentMethod: 'credit_card'
      });

      const payload = {
        amount: Math.round(orderData.totalAmount * 100),
        paymentMethod: 'credit_card',
        installments: cardData.installments || 1,
        customer: {
          name: orderData.customerName,
          email: orderData.customerEmail,
          phone: orderData.customerPhone,
          document: orderData.customerCpf || ''
        },
        card: {
          number: cardData.cardNumber.replace(/\s/g, ''),
          holder_name: cardData.cardHolder,
          exp_month: cardData.expiryMonth,
          exp_year: cardData.expiryYear,
          cvv: cardData.cvv
        },
        billing: {
          address: orderData.address,
          number: orderData.number,
          complement: orderData.complement || '',
          neighborhood: orderData.neighborhood,
          city: orderData.city,
          state: orderData.state,
          zip_code: orderData.cep
        },
        metadata: {
          order_id: order.id,
          order_number: order.order_number
        }
      };

      const response = await fetch(CYBERHUB_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': this.getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Erro ao processar pagamento com cartão');
      }

      const data = await response.json();

      const status = data.status === 'approved' || data.status === 'paid' ? 'paid' : 'processing';

      await this.updateOrderPayment(order.id, {
        transactionId: data.id || data.transaction_id,
        status: status,
        cardLastDigits: cardData.cardNumber.slice(-4),
        installments: cardData.installments || 1
      });

      return {
        success: true,
        order,
        transaction: data,
        status: status
      };
    } catch (error) {
      console.error('Credit card payment error:', error);
      throw error;
    }
  }

  async processBoletoPayment(orderData) {
    try {
      const order = await this.createOrder({
        ...orderData,
        paymentMethod: 'boleto'
      });

      const payload = {
        amount: Math.round(orderData.totalAmount * 100),
        paymentMethod: 'boleto',
        customer: {
          name: orderData.customerName,
          email: orderData.customerEmail,
          phone: orderData.customerPhone,
          document: orderData.customerCpf || ''
        },
        billing: {
          address: orderData.address,
          number: orderData.number,
          complement: orderData.complement || '',
          neighborhood: orderData.neighborhood,
          city: orderData.city,
          state: orderData.state,
          zip_code: orderData.cep
        },
        metadata: {
          order_id: order.id,
          order_number: order.order_number
        }
      };

      const response = await fetch(CYBERHUB_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': this.getAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Erro ao gerar boleto');
      }

      const data = await response.json();

      await this.updateOrderPayment(order.id, {
        transactionId: data.id || data.transaction_id,
        status: 'processing',
        boletoCode: data.barcode || data.boleto_barcode || data.code,
        boletoUrl: data.pdf || data.boleto_url || data.url
      });

      return {
        success: true,
        order,
        transaction: data,
        boletoCode: data.barcode || data.boleto_barcode || data.code,
        boletoUrl: data.pdf || data.boleto_url || data.url
      };
    } catch (error) {
      console.error('Boleto payment error:', error);
      throw error;
    }
  }

  async checkPaymentStatus(transactionId) {
    try {
      const response = await fetch(`${CYBERHUB_API_URL}/${transactionId}`, {
        method: 'GET',
        headers: {
          'Authorization': this.getAuthHeader(),
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error('Erro ao consultar status do pagamento');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Check payment status error:', error);
      throw error;
    }
  }
}

if (typeof window !== 'undefined') {
  window.PaymentIntegration = PaymentIntegration;
}

export default PaymentIntegration;
