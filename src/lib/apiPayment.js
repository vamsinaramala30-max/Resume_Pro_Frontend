import { apiRequest } from './apiClient.js';

export async function apiGetPlans() {
  return apiRequest('/payment/plans', { method: 'GET' });
}

export async function apiGetSubscriptionMe({ token } = {}) {
  return apiRequest('/payment/me', { method: 'GET', token, auth: true });
}

export async function apiGetMyPayments({ token } = {}) {
  return apiRequest('/payment/payments/me', { method: 'GET', token, auth: true });
}

export async function apiPaymentCancel({ token } = {}) {
  return apiRequest('/payment/cancel', { method: 'POST', token, auth: true, body: {} });
}

export async function apiPaymentCreateOrder({ token, plan }) {
  return apiRequest('/payment/create-order', {
    method: 'POST',
    token,
    auth: true,
    body: { plan },
  });
}

export async function apiPaymentVerify({ token, orderId, paymentId, razorpaySignature, plan }) {
  return apiRequest('/payment/verify', {
    method: 'POST',
    token,
    auth: true,
    body: {
      order_id: orderId,
      payment_id: paymentId,
      razorpay_signature: razorpaySignature,
      plan,
    },
  });
}
