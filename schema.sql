-- FYPT D1 Schema
-- Run with: wrangler d1 execute fypt-db --file=schema.sql

-- Main property table
CREATE TABLE IF NOT EXISTS hcad (
  account TEXT PRIMARY KEY,
  owner TEXT DEFAULT '',
  streetNum INTEGER DEFAULT 0,
  addr1 TEXT DEFAULT '',
  addr2 TEXT DEFAULT '',
  addr3 TEXT DEFAULT '',
  hoodCode REAL DEFAULT 0,
  sqFt INTEGER DEFAULT 0,
  landValue INTEGER DEFAULT 0,
  imprvVal INTEGER DEFAULT 0,
  imprvValNoXf INTEGER DEFAULT 0,
  xFeatures INTEGER DEFAULT 0,
  marketValue INTEGER DEFAULT 0,
  priceSqFt REAL DEFAULT 0,
  accrDepPct REAL DEFAULT 0,
  yrUpdated TEXT DEFAULT '',
  structureType TEXT DEFAULT '',
  cadAdj REAL DEFAULT 0,
  cadDesc TEXT DEFAULT 'Not Provided',
  cduAdj REAL DEFAULT 0,
  cduDesc TEXT DEFAULT 'Not Provided',
  grdAdj REAL DEFAULT 0,
  grdDesc TEXT DEFAULT 'Not Provided',
  taxRate REAL DEFAULT 0
);

-- Indexes for comp matching queries
CREATE INDEX IF NOT EXISTS idx_hcad_hoodCode ON hcad(hoodCode);
CREATE INDEX IF NOT EXISTS idx_hcad_sqFt ON hcad(sqFt);
CREATE INDEX IF NOT EXISTS idx_hcad_accrDepPct ON hcad(accrDepPct);
CREATE INDEX IF NOT EXISTS idx_hcad_imprvVal ON hcad(imprvVal);
CREATE INDEX IF NOT EXISTS idx_hcad_streetNum ON hcad(streetNum);

-- Composite index for the comp query's most common filter pattern
CREATE INDEX IF NOT EXISTS idx_hcad_comp ON hcad(hoodCode, sqFt, accrDepPct);

-- FTS5 virtual table for address text search
CREATE VIRTUAL TABLE IF NOT EXISTS hcad_fts USING fts5(
  account,
  addr1,
  content='hcad',
  content_rowid='rowid'
);

-- Triggers to keep FTS in sync with main table
CREATE TRIGGER IF NOT EXISTS hcad_ai AFTER INSERT ON hcad BEGIN
  INSERT INTO hcad_fts(rowid, account, addr1) VALUES (new.rowid, new.account, new.addr1);
END;

CREATE TRIGGER IF NOT EXISTS hcad_ad AFTER DELETE ON hcad BEGIN
  INSERT INTO hcad_fts(hcad_fts, rowid, account, addr1) VALUES('delete', old.rowid, old.account, old.addr1);
END;

CREATE TRIGGER IF NOT EXISTS hcad_au AFTER UPDATE ON hcad BEGIN
  INSERT INTO hcad_fts(hcad_fts, rowid, account, addr1) VALUES('delete', old.rowid, old.account, old.addr1);
  INSERT INTO hcad_fts(rowid, account, addr1) VALUES (new.rowid, new.account, new.addr1);
END;

-- Last updated metadata
CREATE TABLE IF NOT EXISTS lastUpdated (
  id INTEGER PRIMARY KEY DEFAULT 1,
  date TEXT NOT NULL
);
