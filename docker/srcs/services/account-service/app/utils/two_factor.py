import pyotp
import random
import string

def generate_totp_secret() -> str:
    return pyotp.random_base32()

def verify_totp_code(secret: str, code: str) -> bool:
    totp = pyotp.TOTP(secret)
    return totp.verify(code)

def format_totp_secret_for_display(secret: str) -> str:
    return "-".join(secret[i:i + 4] for i in range(0, len(secret), 4))

def generate_backup_codes(n: int = 10) -> list[str]:
    return [
        "-".join(
            "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
            for _ in range(2)
        )
        for _ in range(n)
    ]
