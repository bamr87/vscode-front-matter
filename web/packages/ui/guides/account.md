# Your account

> Change your password, make sign-in safer, and create tokens for other tools.

## What it is for

This is where you look after your own sign-in. To get here, choose your name at the top right, then **Account and security**. Nothing here affects your pages or other people. The studio may ask for your password again before a change, under **Confirm it is you**.

What you are allowed to do in the studio is set elsewhere: see [Who can do what](permissions.md).

## Change your password

1. Open **Sign-in and security**.
2. Under **Password**, enter your **Current password** and a **New password**. It needs at least 12 characters and cannot be a common one.
3. Choose **Change the password**.

If you cannot sign in, choose **Forgot your password?** on the sign-in screen and enter the code from the email.

## Add a second step to sign-in

With an authenticator app, a stolen password is not enough to get in.

1. Under **Authenticator app (TOTP)**, scan the code with the app on your phone, or type in the **Setup key**.
2. Enter the **Code from the app** and choose **Turn it on**.
3. Under **Recovery codes**, choose **Show them** and keep them somewhere safe, away from your phone.

Each recovery code signs you in once if you lose your phone. **Make new ones** cancels the old set.

## Sign in without a password

1. Under **Passkeys**, enter a name for this device in **Name it**.
2. Choose **Add a passkey** and follow your browser. It uses your fingerprint, face, screen lock or security key.
3. Next time, choose **Sign in with a passkey**.

## Sign out a lost or shared computer

1. Open **Sessions**. **This one** marks the browser you are using.
2. Choose **End** beside any you do not recognise, or **End every other session**.
3. If you did not recognise one, change your password too.

## Connect another tool

A token lets a tool, such as the VS Code extension, work as you. Treat it like a password.

1. Open **API tokens** and say **Where it is used**.
2. Pick when it **Expires after**, and tick **Read only** if the tool never needs to change anything.
3. Choose **Issue a token**.
4. Copy it now. It is shown only once.
5. Paste it into the tool.

To stop a tool, revoke its token in the list. It stops working at once.

## When something stops you

- "Not changed: who you are was not confirmed.": you closed the confirmation. Try again and enter your password or code.
- "This window cannot make a passkey.": open the studio in an ordinary browser window.
- A code email does not arrive: check your spam folder, then ask whoever runs the platform whether it can send email.
- You lost both your phone and your recovery codes: ask an administrator to remove the second step.
- You signed up and see no pages: an administrator has to [give you access](permissions.md) first.

You cannot change your email address here. Ask an administrator.

## Next

- [Get started](getting-started.md)
- [When something goes wrong](troubleshooting.md)
