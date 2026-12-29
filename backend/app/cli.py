from datetime import timedelta
import click
from app.extensions import bcrypt, db
from app.models import (
    DonorProfile,
    FoodCategory,
    FoodListing,
    NgoOrganization,
    User,
)
from app.utils.time_utils import utc_now

DEFAULT_CATEGORIES = [
    ("Cooked Meals", 3.0, True),
    ("Bakery & Bread", 8.0, True),
    ("Fresh Produce", 12.0, True),
    ("Dairy & Refrigerated", 4.0, True),
    ("Packaged Dry Goods", 48.0, False),
    ("Event Catering Surplus", 3.0, True),
]


def seed_database(include_demo: bool = True) -> dict:
    """Idempotently seed food categories, default Admin, and Hyderabad Founding Partners."""
    created_categories = 0
    for name, shelf_life, is_perishable in DEFAULT_CATEGORIES:
        if FoodCategory.query.filter_by(name=name).first() is None:
            db.session.add(
                FoodCategory(
                    name=name,
                    default_shelf_life_hours=shelf_life,
                    is_perishable=is_perishable,
                )
            )
            created_categories += 1
    db.session.flush()

    # Default Administrator account
    admin = User.query.filter_by(email="admin@mealmitar.org").first()
    if admin is None:
        admin = User(
            full_name="MealMitar Administrator",
            email="admin@mealmitar.org",
            password_hash=bcrypt.generate_password_hash("Admin@1234").decode("utf-8"),
            phone="+92-300-0000001",
            role="ADMIN",
            default_address="SZABIST University, Hyderabad, Sindh",
            default_lat=25.3822,
            default_lng=68.3477,
        )
        db.session.add(admin)
        db.session.flush()

    if not include_demo:
        db.session.commit()
        return {"categories_added": created_categories, "demo_seeded": False}

    # Founding Partner 1: Radha Krishna ISKCON Center Hyderabad
    iskcon = User.query.filter_by(email="donor@mealmitar.org").first()
    if iskcon is None:
        iskcon = User(
            full_name="ISKCON Kitchen Coordinator",
            email="donor@mealmitar.org",
            password_hash=bcrypt.generate_password_hash("Donor@1234").decode("utf-8"),
            phone="+92-300-2211001",
            role="DONOR",
            default_address="Radha Krishna ISKCON Center, Hirabad, Hyderabad",
            default_lat=25.4051,
            default_lng=68.3694,
        )
        db.session.add(iskcon)
        db.session.flush()
        db.session.add(
            DonorProfile(
                user_id=iskcon.user_id,
                donor_type="COMMERCIAL",
                business_name="Radha Krishna ISKCON Center Hyderabad",
                business_address="Hirabad, Hyderabad, Sindh",
                is_founding_partner=True,
            )
        )

    # Founding Partner 2: Sri Guru Nanak Dev Ji Trust Darbar Sahib
    darbar = User.query.filter_by(email="darbarsahib@mealmitar.org").first()
    if darbar is None:
        darbar = User(
            full_name="Darbar Sahib Langar Seva",
            email="darbarsahib@mealmitar.org",
            password_hash=bcrypt.generate_password_hash("Donor@1234").decode("utf-8"),
            phone="+92-300-2211002",
            role="DONOR",
            default_address="Sri Guru Nanak Dev Ji Trust Darbar Sahib, Saddar, Hyderabad",
            default_lat=25.3960,
            default_lng=68.3665,
        )
        db.session.add(darbar)
        db.session.flush()
        db.session.add(
            DonorProfile(
                user_id=darbar.user_id,
                donor_type="COMMERCIAL",
                business_name="Sri Guru Nanak Dev Ji Trust Darbar Sahib",
                business_address="Saddar / Tilak Incline Area, Hyderabad, Sindh",
                is_founding_partner=True,
            )
        )

    # Individual Recipient (Qasimabad, Hyderabad)
    recipient = User.query.filter_by(email="recipient@mealmitar.org").first()
    if recipient is None:
        recipient = User(
            full_name="Bilal Ahmed",
            email="recipient@mealmitar.org",
            password_hash=bcrypt.generate_password_hash("Recipient@1234").decode("utf-8"),
            phone="+92-301-3344556",
            role="RECIPIENT",
            default_address="Wadhu Wah Road, Qasimabad, Hyderabad",
            default_lat=25.3982,
            default_lng=68.3348,
            intake_capacity=15,
        )
        db.session.add(recipient)

    # Verified NGO (Latifabad, Hyderabad)
    ngo_user = User.query.filter_by(email="ngo@mealmitar.org").first()
    if ngo_user is None:
        ngo_user = User(
            full_name="Ayesha Soomro",
            email="ngo@mealmitar.org",
            password_hash=bcrypt.generate_password_hash("Ngo@1234").decode("utf-8"),
            phone="+92-333-4455667",
            role="NGO",
            default_address="Latifabad Unit 7, Hyderabad",
            default_lat=25.3712,
            default_lng=68.3536,
            intake_capacity=80,
        )
        db.session.add(ngo_user)
        db.session.flush()
        db.session.add(
            NgoOrganization(
                user_id=ngo_user.user_id,
                organization_name="Hyderabad Hope Shelter",
                registration_number="SINDH-SWD-2024-881",
                organization_type="SHELTER",
                intake_capacity_servings=80,
                service_area="Hyderabad, Sindh",
                verification_status="APPROVED",
                reviewed_by=admin.user_id,
                reviewed_at=utc_now(),
            )
        )

    # Community Volunteer
    volunteer = User.query.filter_by(email="volunteer@mealmitar.org").first()
    if volunteer is None:
        volunteer = User(
            full_name="Kamran Shah",
            email="volunteer@mealmitar.org",
            password_hash=bcrypt.generate_password_hash("Volunteer@1234").decode("utf-8"),
            phone="+92-345-5566778",
            role="VOLUNTEER",
            default_address="Thandi Sarak, Hyderabad",
            default_lat=25.3885,
            default_lng=68.3562,
        )
        db.session.add(volunteer)

    db.session.flush()

    # Authentic Hyderabad surplus listings from our 2 Founding Community Partners
    if FoodListing.query.count() == 0:
        cooked = FoodCategory.query.filter_by(name="Cooked Meals").first()
        bakery = FoodCategory.query.filter_by(name="Bakery & Bread").first()
        catering = FoodCategory.query.filter_by(name="Event Catering Surplus").first()
        now = utc_now()

        sample_listings = [
            FoodListing(
                donor_id=darbar.user_id,
                category_id=cooked.category_id,
                title="35 Packs Fresh Langar Daal-Roti & Rice",
                description="Freshly prepared community Langar daal, tandoori roti, and steamed rice packed for immediate shelter distribution.",
                quantity_value=35,
                quantity_unit="PACKS",
                estimated_servings=35,
                is_bulk=True,
                dietary_type="VEG",
                image_url="/images/food-daal-chawal.jpg",
                schedule_type="RECURRING",
                recurrence_pattern="Every Friday & Sunday · 2:00 PM – 4:00 PM (Langar Seva)",
                food_condition="FRESHLY_COOKED",
                prepared_at=now - timedelta(minutes=30),
                pickup_address="Sri Guru Nanak Dev Ji Trust Darbar Sahib, Saddar, Hyderabad",
                pickup_lat=25.3960,
                pickup_lng=68.3665,
                pickup_instructions="Langar Hall courtyard desk; verify Pickup OTP on arrival.",
                collection_deadline=now + timedelta(hours=2, minutes=30),
                status="AVAILABLE",
            ),
            FoodListing(
                donor_id=iskcon.user_id,
                category_id=catering.category_id,
                title="25 Boxes Satvik Khichdi & Puri-Sabzi Prasad",
                description="100% pure vegetarian Satvik prasad boxes remaining from afternoon community congregation.",
                quantity_value=25,
                quantity_unit="PACKS",
                estimated_servings=25,
                is_bulk=True,
                dietary_type="VEG",
                image_url="/images/food-catering.jpg",
                schedule_type="RECURRING",
                recurrence_pattern="Every Sunday · 1:00 PM – 3:00 PM (Satvik Prasad Window)",
                food_condition="FRESHLY_COOKED",
                prepared_at=now - timedelta(minutes=40),
                pickup_address="Radha Krishna ISKCON Center, Hirabad, Hyderabad",
                pickup_lat=25.4051,
                pickup_lng=68.3694,
                pickup_instructions="Prasad distribution counter near main gate.",
                collection_deadline=now + timedelta(hours=2, minutes=20),
                status="AVAILABLE",
            ),
            FoodListing(
                donor_id=iskcon.user_id,
                category_id=cooked.category_id,
                title="12 Packs Satvik Vegetable Pulao & Dal Prasad",
                description="Individually packed vegetarian prasad meal boxes suitable for nearby families.",
                quantity_value=12,
                quantity_unit="PACKS",
                estimated_servings=12,
                is_bulk=False,
                dietary_type="VEG",
                image_url="/images/food-biryani.jpg",
                schedule_type="INSTANT",
                food_condition="FRESHLY_COOKED",
                prepared_at=now - timedelta(hours=1),
                pickup_address="Radha Krishna ISKCON Center, Hirabad, Hyderabad",
                pickup_lat=25.4044,
                pickup_lng=68.3681,
                pickup_instructions="Ask for Kitchen Seva coordinator at side counter.",
                collection_deadline=now + timedelta(hours=2),
                status="AVAILABLE",
            ),
            FoodListing(
                donor_id=darbar.user_id,
                category_id=bakery.category_id,
                title="10 Packs Fresh Langar Roti, Sabzi & Sweet Halwa",
                description="Clean paper-wrapped family packs prepared this evening for neighborhood collection.",
                quantity_value=10,
                quantity_unit="PACKS",
                estimated_servings=10,
                is_bulk=False,
                dietary_type="VEG",
                image_url="/images/food-bakery.jpg",
                schedule_type="INSTANT",
                food_condition="FRESHLY_COOKED",
                prepared_at=now - timedelta(minutes=50),
                pickup_address="Sri Guru Nanak Dev Ji Trust Darbar Sahib, Saddar, Hyderabad",
                pickup_lat=25.3948,
                pickup_lng=68.3652,
                pickup_instructions="Main Darbar Sahib volunteer gate.",
                collection_deadline=now + timedelta(minutes=55),
                status="AVAILABLE",
            ),
        ]
        db.session.add_all(sample_listings)

    db.session.commit()
    return {"categories_added": created_categories, "demo_seeded": True}


def register_cli(app):
    @app.cli.command("init-db")
    def init_db_command():
        """Create all database tables directly from SQLAlchemy models."""
        db.create_all()
        click.echo("Database tables ensured.")

    @app.cli.command("seed")
    @click.option("--no-demo", is_flag=True, help="Seed only categories and Admin account.")
    def seed_command(no_demo: bool):
        """Seed food categories, default Admin, and Hyderabad Founding Partners."""
        db.create_all()
        result = seed_database(include_demo=not no_demo)
        click.echo(f"Seed complete: {result}")
