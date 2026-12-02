/**
 * Notification preferences, as the iOS app groups them (Settings › Push Notifications,
 * PushNotificationCategory.swift). Keys are the `/user/setting` names the backend reads; a key
 * with no saved row is on. Message alerts live on the messaging relayer, so they stay in the app.
 */

export type NotificationSettingKey =
  | 'received_token_push'
  | 'price_alert_push'
  | 'onramp_push'
  | 'offramp_push'
  | 'social_summary_push'
  | 'post_like_push'
  | 'comment_like_push'
  | 'comment_push'
  | 'mention_push'
  | 'new_follower_push'
  | 'repost_push'
  | 'recommended_post_push'
  | 'recommended_user_push'
  | 'tip_push'
  | 'subscription_payment_push'
  | 'spt_push'
  | 'governance_push'
  | 'premium_plus_push'
  | 'mydata_disclosure_push'
  | 'product_announcement_push'
  | 'deposit_completed_email'
  | 'withdraw_completed_email'
  | 'content_removed_email'
  | 'content_reinstated_email'
  | 'report_actioned_email'

export const NOTIFICATION_TITLES: Record<NotificationSettingKey, string> = {
  received_token_push: 'Received tokens',
  price_alert_push: 'Price alerts',
  onramp_push: 'Deposits',
  offramp_push: 'Withdrawals',
  social_summary_push: 'Social activity summary',
  post_like_push: 'Post likes',
  comment_like_push: 'Comment likes',
  comment_push: 'Comments',
  mention_push: 'Mentions',
  new_follower_push: 'New followers',
  repost_push: 'Reposts',
  recommended_post_push: 'Trending posts',
  recommended_user_push: 'People you may know',
  tip_push: 'Tips',
  subscription_payment_push: 'Subscriptions',
  spt_push: 'SPT activity',
  governance_push: 'Governance & media rights',
  premium_plus_push: 'Premium+ updates',
  mydata_disclosure_push: 'MyData requests',
  product_announcement_push: 'Product announcements',
  deposit_completed_email: 'Deposit receipts',
  withdraw_completed_email: 'Withdrawal receipts',
  content_removed_email: 'Content removed',
  content_reinstated_email: 'Content reinstated',
  report_actioned_email: 'Report outcomes',
}

export type NotificationSection = {
  id: string
  title: string
  /** `{name}` becomes the signed-in user's name, as in the iOS sample alerts. */
  footer: string
  settings: NotificationSettingKey[]
}

export type NotificationCategory = {
  id: string
  title: string
  channels: 'Push' | 'Email' | 'Push & Email'
  sections: NotificationSection[]
}

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  {
    id: 'wallet',
    title: 'Wallet',
    channels: 'Push & Email',
    sections: [
      {
        id: 'wallet',
        title: 'Wallet alerts',
        footer: 'e.g. “{name} sent you 12 myUSD.”',
        settings: ['received_token_push', 'price_alert_push', 'onramp_push', 'offramp_push'],
      },
      {
        id: 'wallet-email',
        title: 'Email',
        footer: 'Receipts for completed deposits and withdrawals, sent to your account email.',
        settings: ['deposit_completed_email', 'withdraw_completed_email'],
      },
    ],
  },
  {
    id: 'social',
    title: 'Social activity',
    channels: 'Push',
    sections: [
      { id: 'social-summary', title: 'Summary', footer: 'e.g. “{name} and 4 others liked your post.”', settings: ['social_summary_push'] },
      {
        id: 'social-activity',
        title: 'Activity',
        footer: 'e.g. “{name} liked your post.”',
        settings: ['post_like_push', 'comment_like_push', 'comment_push', 'mention_push', 'new_follower_push', 'repost_push'],
      },
      {
        id: 'social-recommendations',
        title: 'Recommendations',
        footer: 'At most one a day, never the same post or person twice in a week.',
        settings: ['recommended_post_push', 'recommended_user_push'],
      },
    ],
  },
  {
    id: 'tokens',
    title: 'Tokens & tips',
    channels: 'Push',
    sections: [
      {
        id: 'tokens-and-tips',
        title: 'Token & tip alerts',
        footer: 'e.g. “{name} tipped your post 5 MySo.”',
        settings: ['tip_push', 'subscription_payment_push', 'spt_push'],
      },
    ],
  },
  {
    id: 'governance',
    title: 'Governance',
    channels: 'Push',
    sections: [
      {
        id: 'governance',
        title: 'Governance alerts',
        footer: 'e.g. “A governance proposal moved to community voting.”',
        settings: ['governance_push'],
      },
    ],
  },
  {
    id: 'account',
    title: 'Account & data',
    channels: 'Push',
    sections: [
      { id: 'account', title: 'Account alerts', footer: 'e.g. “Welcome to Premium+.”', settings: ['premium_plus_push', 'mydata_disclosure_push'] },
    ],
  },
  {
    id: 'moderation',
    title: 'Moderation',
    channels: 'Email',
    sections: [
      {
        id: 'moderation-email',
        title: 'Email',
        footer: 'Notices about your content and the reports you file. Account suspension notices are always emailed.',
        settings: ['content_removed_email', 'content_reinstated_email', 'report_actioned_email'],
      },
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    channels: 'Push',
    sections: [
      {
        id: 'marketing',
        title: 'Marketing alerts',
        footer: 'e.g. “New on DripDrop: Post Social Proof Tokens are live.”',
        settings: ['product_announcement_push'],
      },
    ],
  },
]

/** A missing row means on (iOS `PushNotificationPreferenceStore` default). */
export function notificationEnabled(values: Record<string, string>, key: NotificationSettingKey): boolean {
  return values[key] !== 'false'
}
