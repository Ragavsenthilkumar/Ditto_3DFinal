"""SMTP email delivery and DNS/MX domain validation service."""

from __future__ import annotations

import smtplib
import socket
import ssl
from email.message import EmailMessage
from typing import Literal, Optional

import dns.exception
import dns.resolver

from app.core.config import Settings, get_settings
from app.utils.logger import get_logger

logger = get_logger("ditto3d.email")


class EmailValidationError(Exception):
    """Raised when an email domain fails DNS/MX verification."""


class EmailDeliveryError(Exception):
    """Raised when SMTP email delivery is unconfigured or fails."""


class EmailService:
    """Validates mail domains via DNS/MX and sends transactional OTP emails via SMTP."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()

    def check_domain_mx(self, domain: str) -> None:
        """Verify that the email domain has valid MX (or fallback A/AAAA) DNS records."""
        if not self.settings.DITTO3D_CHECK_MX or self.settings.DITTO3D_EMAIL_HOST.strip():
            return

        resolver = dns.resolver.Resolver()
        resolver.lifetime = 3.0
        try:
            answers = resolver.resolve(domain, "MX")
            if answers:
                return
        except dns.resolver.NXDOMAIN as exc:
            raise EmailValidationError(
                "This email domain does not exist. Please check your email address."
            ) from exc
        except dns.resolver.NoAnswer:
            try:
                a_answers = resolver.resolve(domain, "A")
                if a_answers:
                    return
            except dns.resolver.NXDOMAIN as exc:
                raise EmailValidationError(
                    "This email domain does not exist. Please check your email address."
                ) from exc
            except (dns.resolver.NoAnswer, dns.exception.DNSException) as exc:
                raise EmailValidationError(
                    "This email domain cannot receive emails. Please use a valid email address."
                ) from exc
        except (dns.resolver.NoNameservers, dns.exception.Timeout):
            # Network/DNS unavailable (e.g. offline environment); allow syntax + OTP verification
            logger.warning("DNS/MX lookup timed out for domain=%s; skipping MX check.", domain)
        except dns.exception.DNSException as exc:
            raise EmailValidationError(
                "Unable to verify this email domain. Please check your email address."
            ) from exc

    def send_otp_email(
        self,
        recipient: str,
        otp: str,
        purpose: Literal["verify_email", "reset_password"],
        expires_minutes: int = 5,
    ) -> None:
        """Send a 6-digit verification or password-reset OTP via SMTP."""
        host = self.settings.DITTO3D_EMAIL_HOST.strip()
        sender = (
            self.settings.DITTO3D_EMAIL_FROM.strip()
            or self.settings.DITTO3D_EMAIL_USERNAME.strip()
        )
        if not host or not sender:
            is_local_dev = (
                self.settings.DITTO3D_DEV_CONSOLE_EMAIL
                and not self.settings.DITTO3D_COOKIE_SECURE
                and (
                    "localhost" in self.settings.DITTO3D_FRONTEND_URL
                    or "127.0.0.1" in self.settings.DITTO3D_FRONTEND_URL
                )
            )
            if is_local_dev:
                logger.warning(
                    "SMTP is not configured; printing %s OTP to local server console for %s: %s",
                    purpose,
                    recipient,
                    otp,
                )
                print(
                    f"\n[Ditto3D Local Dev OTP] {purpose} code for {recipient}: {otp} (expires in {expires_minutes}m)\n",
                    flush=True,
                )
                return
            raise EmailDeliveryError(
                "Email delivery is not configured on this server. Please contact the administrator."
            )

        if "\r" in recipient or "\n" in recipient or "\r" in sender or "\n" in sender:
            raise EmailValidationError("Invalid email header characters.")

        if purpose == "verify_email":
            subject = "Ditto3D — Verify your email address"
            heading = "Verify your Ditto3D email"
            intro = "Use the 6-digit verification code below to activate your Ditto3D account:"
        else:
            subject = "Ditto3D — Password reset code"
            heading = "Reset your Ditto3D password"
            intro = "Use the 6-digit verification code below to reset your Ditto3D password:"

        plain_body = (
            f"{heading}\n\n"
            f"{intro}\n\n"
            f"Verification Code: {otp}\n\n"
            f"This code expires in {expires_minutes} minutes.\n"
            "If you did not request this, you can safely ignore this email.\n"
        )
        html_body = f"""
        <div style="font-family:Inter,Arial,sans-serif;background:#121110;color:#F4F0EA;padding:28px;border-radius:16px;max-width:480px;margin:0 auto;">
          <h2 style="margin:0 0 12px;color:#D9B68C;">{heading}</h2>
          <p style="margin:0 0 18px;color:#C8C0B4;font-size:14px;line-height:1.5;">{intro}</p>
          <div style="background:#1C1A18;border:1px solid #332E28;border-radius:12px;padding:16px;text-align:center;margin:0 0 18px;">
            <span style="font-size:28px;font-weight:700;letter-spacing:8px;color:#F4F0EA;">{otp}</span>
          </div>
          <p style="margin:0;color:#8E877D;font-size:12px;">
            This code expires in {expires_minutes} minutes. If you did not request this, please ignore this email.
          </p>
        </div>
        """

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = recipient
        msg.set_content(plain_body)
        msg.add_alternative(html_body, subtype="html")

        port = int(self.settings.DITTO3D_EMAIL_PORT)
        username = self.settings.DITTO3D_EMAIL_USERNAME.strip()
        raw_password = self.settings.DITTO3D_EMAIL_PASSWORD.strip()
        # Google displays 16-char App Passwords in 4-char space-separated groups; normalize for Gmail SMTP.
        password = (
            raw_password.replace(" ", "")
            if host.lower() == "smtp.gmail.com"
            else raw_password
        )

        try:
            if self.settings.DITTO3D_EMAIL_USE_SSL:
                context = ssl.create_default_context()
                with smtplib.SMTP_SSL(host, port, timeout=15, context=context) as smtp:
                    if username and password:
                        smtp.login(username, password)
                    smtp.send_message(msg)
            else:
                with smtplib.SMTP(host, port, timeout=15) as smtp:
                    smtp.ehlo()
                    if self.settings.DITTO3D_EMAIL_USE_TLS:
                        context = ssl.create_default_context()
                        smtp.starttls(context=context)
                        smtp.ehlo()
                    if username and password:
                        smtp.login(username, password)
                    smtp.send_message(msg)
            logger.info("Sent %s OTP email to %s", purpose, recipient)
        except socket.gaierror as exc:
            logger.error(
                "DNS resolution failed for SMTP host=%s while sending %s email to %s",
                host,
                purpose,
                recipient,
            )
            raise EmailDeliveryError(
                "Unable to reach the email server (DNS lookup failed). Please try again later."
            ) from exc
        except (TimeoutError, socket.timeout) as exc:
            logger.error(
                "SMTP connection timed out (host=%s, port=%s) while sending %s email to %s",
                host,
                port,
                purpose,
                recipient,
            )
            raise EmailDeliveryError(
                "Email server connection timed out. Please check your network or try again later."
            ) from exc
        except smtplib.SMTPAuthenticationError as exc:
            logger.error(
                "SMTP authentication failed while sending %s email to %s (code=%s)",
                purpose,
                recipient,
                exc.smtp_code,
            )
            raise EmailDeliveryError(
                "Unable to send verification email. Please try again later."
            ) from exc
        except (
            smtplib.SMTPConnectError,
            smtplib.SMTPServerDisconnected,
            smtplib.SMTPRecipientsRefused,
            smtplib.SMTPException,
            OSError,
        ) as exc:
            logger.error(
                "SMTP delivery failed for %s email to %s: %s",
                purpose,
                recipient,
                type(exc).__name__,
            )
            raise EmailDeliveryError(
                "Unable to send verification email. Please try again later."
            ) from exc
        except Exception as exc:
            logger.error(
                "Unexpected error sending %s email to %s: %s",
                purpose,
                recipient,
                type(exc).__name__,
            )
            raise EmailDeliveryError(
                "Unable to send verification email. Please try again later."
            ) from exc
