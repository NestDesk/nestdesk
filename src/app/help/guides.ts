export type HelpGuide = {
  id: string;
  title: string;
  steps: string[];
  tip?: string;
  keywords?: string;
  paidPlan?: boolean;
  nextGuide?: string;
  action: { label: string; href: string };
};

export type HelpTopic = {
  id: string;
  title: string;
  summary: string;
  guides: HelpGuide[];
};

export const resetPassword: HelpGuide = {
  id: "reset-password",
  title: "Reset a forgotten password",
  steps: [
    "On the sign-in screen, select **Forgot password?**",
    "Enter the email you registered with and select **Send reset link**.",
    "Open the link in the most recent reset email. Enter your new password twice. Use at least eight characters, including an uppercase letter, a lowercase letter and a number.",
    "Select **Update password**, then sign in with the new password.",
  ],
  tip: "No email? Check your spam folder and the spelling of your address. If the link has expired, request a new one.",
  keywords: "forgot login log in sign in recover account locked out change password",
  action: { label: "Reset password", href: "/forgot-password" },
};
