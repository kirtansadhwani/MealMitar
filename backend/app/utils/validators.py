import re

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_REGEX = re.compile(r"^[0-9+\-\s()]{7,25}$")


def validate_email(email: str | None) -> bool:
    return bool(email and EMAIL_REGEX.match(email.strip()))


def validate_phone(phone: str | None) -> bool:
    return bool(phone and PHONE_REGEX.match(phone.strip()))


def validate_coordinates(lat, lng) -> tuple[float, float] | None:
    try:
        lat_f = float(lat)
        lng_f = float(lng)
    except (TypeError, ValueError):
        return None
    if not (-90.0 <= lat_f <= 90.0 and -180.0 <= lng_f <= 180.0):
        return None
    return lat_f, lng_f


def estimate_servings(quantity_value: float, quantity_unit: str) -> int:
    """Standardized conversion to estimated servings for matching & impact."""
    unit = (quantity_unit or "SERVINGS").upper()
    if unit == "SERVINGS":
        return max(1, round(quantity_value))
    if unit == "KG":
        # 1 serving = 0.4 kg (FAO/UNEP standard baseline) => 2.5 servings per kg
        return max(1, round(quantity_value / 0.4))
    if unit == "PACKS":
        return max(1, round(quantity_value))
    if unit == "TRAYS":
        # Standard catering tray yields ~10 servings
        return max(1, round(quantity_value * 10))
    return max(1, round(quantity_value))
