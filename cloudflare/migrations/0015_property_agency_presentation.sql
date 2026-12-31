-- Additive, app-scoped agency profiles and listing presentations. No duplicate identity provider.
CREATE TABLE IF NOT EXISTS property_agencies (
 id TEXT PRIMARY KEY, owner_subject TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL, theme TEXT NOT NULL CHECK(theme IN ('navy','teal','plum','gold')),
 brand_public INTEGER NOT NULL DEFAULT 0 CHECK(brand_public IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS property_agencies_owner ON property_agencies(owner_subject,created_at);
CREATE TABLE IF NOT EXISTS property_listing_details (
 listing_id TEXT PRIMARY KEY REFERENCES listings(id),
 agency_id TEXT REFERENCES property_agencies(id),
 author_role TEXT NOT NULL CHECK(author_role IN ('landlord','tenant','agency')),
 description TEXT NOT NULL, property_kind TEXT NOT NULL CHECK(property_kind IN ('apartment','house','commercial','land','room','other')),
 bedrooms INTEGER CHECK(bedrooms IS NULL OR (bedrooms>=0 AND bedrooms<=30)),
 visual_mode TEXT NOT NULL CHECK(visual_mode IN ('own','template','crafted','curated')),
 visual_style TEXT NOT NULL CHECK(visual_style IN ('apartment','house','commercial','land','neutral')),
 visual_approved INTEGER NOT NULL CHECK(visual_approved=1),
 photo_key TEXT UNIQUE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS property_listing_agency ON property_listing_details(agency_id,listing_id);
