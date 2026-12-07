/** Every email the store sends, with the default wording. Each one is editable under Store > Emails. */
export type StoreEmailEvent =
  | 'order_received'
  | 'new_order'
  | 'order_processing'
  | 'order_on_hold'
  | 'order_shipped'
  | 'order_completed'
  | 'order_cancelled'
  | 'order_refunded'
  | 'order_failed'
  | 'customer_note'
  | 'return_requested'
  | 'return_approved'
  | 'return_rejected'
  | 'abandoned_cart'
  | 'low_stock'
  | 'account_created'
  | 'password_reset'
  | 'gift_card'
  | 'review_received'
  | 'subscription_started'
  | 'subscription_upcoming'
  | 'subscription_payment_failed'
  | 'subscription_cancelled'
  | 'subscription_ended'
  | 'subscription_new'

export type EmailDefault = {
  event: StoreEmailEvent
  title: string
  recipient: 'customer' | 'admin'
  subject: string
  heading: string
  body: string
  attachInvoice?: boolean
}

const ORDER = '{{order_summary}}'

export const EMAIL_DEFAULTS: EmailDefault[] = [
  {
    event: 'order_received',
    title: 'Order received (to the customer)',
    recipient: 'customer',
    subject: 'Your {{site_title}} order {{order_number}}',
    heading: 'Thank you for your order',
    body: `Hi {{customer_name}},\n\nWe have received your order {{order_number}}. Here is what you ordered:\n\n${ORDER}\n\n{{payment_instructions}}\n\nYou can see your order at any time here: {{order_link}}`,
    attachInvoice: true,
  },
  {
    event: 'new_order',
    title: 'New order (to you)',
    recipient: 'admin',
    subject: 'New order {{order_number}} ({{order_total}})',
    heading: 'New order {{order_number}}',
    body: `{{customer_name}} ({{customer_email}}) placed an order.\n\n${ORDER}\n\nPayment: {{payment_method}}\n\nOpen it in the admin: {{admin_link}}`,
  },
  {
    event: 'order_processing',
    title: 'Payment received, order being prepared',
    recipient: 'customer',
    subject: 'We are preparing your order {{order_number}}',
    heading: 'Payment received',
    body: `Hi {{customer_name}},\n\nThanks, we have received your payment and are preparing order {{order_number}}.\n\n${ORDER}`,
  },
  {
    event: 'order_on_hold',
    title: 'Order on hold (waiting for payment)',
    recipient: 'customer',
    subject: 'Your order {{order_number}} is waiting for payment',
    heading: 'Waiting for your payment',
    body: `Hi {{customer_name}},\n\nYour order {{order_number}} is on hold until we receive your payment.\n\n{{payment_instructions}}\n\n${ORDER}`,
  },
  {
    event: 'order_shipped',
    title: 'Order shipped',
    recipient: 'customer',
    subject: 'Your order {{order_number}} is on its way',
    heading: 'Your order has shipped',
    body: `Hi {{customer_name}},\n\nGood news: order {{order_number}} is on its way.\n\nTracking: {{tracking}}\n\n${ORDER}`,
  },
  {
    event: 'order_completed',
    title: 'Order completed',
    recipient: 'customer',
    subject: 'Your order {{order_number}} is complete',
    heading: 'Order complete',
    body: `Hi {{customer_name}},\n\nYour order {{order_number}} is complete. Thank you for shopping with us.\n\n{{downloads}}\n\n${ORDER}`,
  },
  {
    event: 'order_cancelled',
    title: 'Order cancelled',
    recipient: 'customer',
    subject: 'Your order {{order_number}} has been cancelled',
    heading: 'Order cancelled',
    body: `Hi {{customer_name}},\n\nYour order {{order_number}} has been cancelled. If you have questions, just reply to this email.`,
  },
  {
    event: 'order_refunded',
    title: 'Order refunded',
    recipient: 'customer',
    subject: 'Refund for your order {{order_number}}',
    heading: 'Your refund',
    body: `Hi {{customer_name}},\n\nWe have refunded {{refund_amount}} for order {{order_number}}.\n\n{{refund_reason}}\n\nIt can take a few days to appear on your statement.`,
  },
  {
    event: 'order_failed',
    title: 'Payment failed (to you)',
    recipient: 'admin',
    subject: 'Payment failed for order {{order_number}}',
    heading: 'Payment failed',
    body: `The payment for order {{order_number}} ({{order_total}}) by {{customer_name}} failed.\n\n{{admin_link}}`,
  },
  {
    event: 'customer_note',
    title: 'Note added to an order',
    recipient: 'customer',
    subject: 'A note about your order {{order_number}}',
    heading: 'A note about your order',
    body: `Hi {{customer_name}},\n\n{{note}}\n\nOrder {{order_number}}: {{order_link}}`,
  },
  {
    event: 'return_requested',
    title: 'Return requested (to you)',
    recipient: 'admin',
    subject: 'Return request for order {{order_number}}',
    heading: 'New return request',
    body: `{{customer_name}} asked to return items from order {{order_number}}.\n\n{{return_items}}\n\nReason: {{return_reason}}\n\nReview it: {{admin_link}}`,
  },
  {
    event: 'return_approved',
    title: 'Return approved',
    recipient: 'customer',
    subject: 'Your return for order {{order_number}} is approved',
    heading: 'Return approved',
    body: `Hi {{customer_name}},\n\nYour return for order {{order_number}} is approved.\n\n{{note}}`,
  },
  {
    event: 'return_rejected',
    title: 'Return not approved',
    recipient: 'customer',
    subject: 'About your return for order {{order_number}}',
    heading: 'About your return',
    body: `Hi {{customer_name}},\n\nUnfortunately we cannot accept the return for order {{order_number}}.\n\n{{note}}`,
  },
  {
    event: 'abandoned_cart',
    title: 'Abandoned basket reminder',
    recipient: 'customer',
    subject: 'You left something in your basket',
    heading: 'Still thinking it over?',
    body: `Hi {{customer_name}},\n\nYou left these in your basket at {{site_title}}:\n\n{{cart_items}}\n\nPick up where you left off: {{cart_link}}`,
  },
  {
    event: 'low_stock',
    title: 'Low stock (to you)',
    recipient: 'admin',
    subject: 'Low stock: {{product}}',
    heading: 'Low stock',
    body: `{{product}} {{sku}} is down to {{stock}}.\n\n{{link}}`,
  },
  {
    event: 'account_created',
    title: 'Account created',
    recipient: 'customer',
    subject: 'Welcome to {{site_title}}',
    heading: 'Welcome',
    body: `Hi {{customer_name}},\n\nYour account is ready. You can see your orders, downloads and addresses here: {{account_link}}`,
  },
  {
    event: 'password_reset',
    title: 'Password reset',
    recipient: 'customer',
    subject: 'Reset your {{site_title}} password',
    heading: 'Reset your password',
    body: `Hi {{customer_name}},\n\nSomeone asked to reset the password for your account. If it was you, choose a new password here (the link works for one hour):\n\n{{reset_link}}\n\nIf it was not you, you can ignore this email.`,
  },
  {
    event: 'gift_card',
    title: 'Gift card',
    recipient: 'customer',
    subject: 'You have received a {{site_title}} gift card',
    heading: 'A gift card for you',
    body: `Hi,\n\n{{gift_from}} sent you a gift card worth {{gift_amount}}.\n\n{{gift_message}}\n\nYour code: {{gift_code}}\n\nUse it at checkout: {{shop_link}}`,
  },
  {
    event: 'review_received',
    title: 'New review to approve (to you)',
    recipient: 'admin',
    subject: 'New review of {{product}}',
    heading: 'New review',
    body: `{{customer_name}} gave {{product}} {{rating}} out of 5.\n\n{{review}}\n\nApprove it: {{admin_link}}`,
  },
{
    event: 'subscription_started',
    title: 'Subscription started',
    recipient: 'customer',
    subject: 'Your {{site_title}} subscription has started',
    heading: 'Thanks for subscribing',
    body: `Hi {{customer_name}},\n\nYour subscription to {{subscription_items}} has started.\n\nSchedule: {{subscription_schedule}}\nNext payment: {{next_payment}}\n\nYou can skip a delivery, change how often or how many, or cancel any time in your account: {{subscriptions_link}}`,
  },
  {
    event: 'subscription_upcoming',
    title: 'Next subscription order coming up',
    recipient: 'customer',
    subject: 'Your next {{site_title}} order is on {{next_payment}}',
    heading: 'Your next order is coming up',
    body: `Hi {{customer_name}},\n\nYour next subscription order for {{subscription_items}} will be placed on {{next_payment}}.\n\nWant to skip it or change something? {{subscriptions_link}}`,
  },
  {
    event: 'subscription_payment_failed',
    title: 'Subscription payment failed',
    recipient: 'customer',
    subject: 'We could not take your {{site_title}} subscription payment',
    heading: 'Your payment did not go through',
    body: `Hi {{customer_name}},\n\nWe tried to take the payment for your subscription to {{subscription_items}}, but it did not go through ({{error}}).\n\nWe will try again on {{retry_date}}. To keep your subscription going, please update your payment method: {{subscriptions_link}}`,
  },
  {
    event: 'subscription_cancelled',
    title: 'Subscription cancelled',
    recipient: 'customer',
    subject: 'Your {{site_title}} subscription is cancelled',
    heading: 'Subscription cancelled',
    body: `Hi {{customer_name}},\n\nYour subscription to {{subscription_items}} is cancelled. {{cancel_note}}\n\nChanged your mind? You can subscribe again any time: {{shop_link}}`,
  },
  {
    event: 'subscription_ended',
    title: 'Subscription ended',
    recipient: 'customer',
    subject: 'Your {{site_title}} subscription has ended',
    heading: 'Your subscription has ended',
    body: `Hi {{customer_name}},\n\nYour subscription to {{subscription_items}} has now ended. Thank you for being with us.\n\n{{shop_link}}`,
  },
  {
    event: 'subscription_new',
    title: 'New subscription or cancellation (to you)',
    recipient: 'admin',
    subject: 'Subscription {{subscription_event}}: {{subscription_items}}',
    heading: 'Subscription {{subscription_event}}',
    body: `{{customer_name}} ({{customer_email}}): {{subscription_items}}, {{subscription_schedule}}.\n\n{{admin_link}}`,
  },
]

