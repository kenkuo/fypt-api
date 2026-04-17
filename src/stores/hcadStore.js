export default class HcadStore {
  #db;

  constructor(db) {
    this.#db = db;
  }

  async getLastUpdated() {
    try {
      const result = await this.#db
        .prepare("SELECT date FROM lastUpdated WHERE id = 1")
        .first();
      return { lastUpdated: result?.date ?? null };
    } catch (err) {
      console.log(err);
      return this.#err();
    }
  }

  async getAccountID(address) {
    try {
      const addressArray = address.split(" ");
      const excludeWords = [
        "ST", "LN", "STREET", "LANE", "AVE", "AVENUE",
        "DR", "DRIVE", "JCT", "JUNCTION", "PKWY", "PARKWAY",
        "PL", "PLACE", "RD", "ROAD", "RTE", "ROUTE",
      ];

      const streetNum = parseInt(addressArray[0], 10);
      let streetName = "";

      for (let i = 1; i < addressArray.length; i++) {
        if (!excludeWords.includes(addressArray[i].toUpperCase())) {
          streetName += " " + addressArray[i];
        }
      }
      streetName = streetName.trim();

      // Use FTS5 for address text search combined with exact streetNum match
      const results = await this.#db
        .prepare(
          `SELECT h.account, h.owner, h.addr1, h.addr2, h.addr3
           FROM hcad h
           JOIN hcad_fts fts ON h.account = fts.account
           WHERE h.streetNum = ?1
             AND hcad_fts MATCH ?2
           LIMIT 20`
        )
        .bind(streetNum, streetName)
        .all();

      return results.results;
    } catch (err) {
      console.log(err);
      return this.#err();
    }
  }

  async getProperty(account) {
    try {
      const result = await this.#db
        .prepare("SELECT * FROM hcad WHERE account = ?1")
        .bind(account)
        .first();
      return result;
    } catch (err) {
      console.log(err);
      return this.#err();
    }
  }

  async getComps(account) {
    try {
      const subjectProperty = await this.getProperty(account);

      if (!subjectProperty) {
        return this.#err("Property not found");
      }

      const { hoodCode, sqFt, accrDepPct, cadAdj, cduAdj, grdAdj, imprvVal } =
        subjectProperty;

      // Build dynamic WHERE clauses for optional adjustments
      let conditions = `
        hoodCode = ?1
        AND accrDepPct < 1.0
        AND sqFt BETWEEN ?2 AND ?3
        AND accrDepPct BETWEEN ?4 AND ?5
        AND imprvVal BETWEEN ?6 AND ?7
        AND account != ?8
      `;

      const bindings = [
        hoodCode,
        sqFt * 0.9,
        sqFt * 1.1,
        accrDepPct - 0.05,
        accrDepPct + 0.05,
        imprvVal * 0.75,
        imprvVal * 1.25,
        account,
      ];

      let paramIdx = 9;

      if (cadAdj) {
        conditions += ` AND cadAdj BETWEEN ?${paramIdx} AND ?${paramIdx + 1}`;
        bindings.push(cadAdj * 0.85, cadAdj * 1.15);
        paramIdx += 2;
      }
      if (cduAdj) {
        conditions += ` AND cduAdj BETWEEN ?${paramIdx} AND ?${paramIdx + 1}`;
        bindings.push(cduAdj - 0.05, cduAdj + 0.05);
        paramIdx += 2;
      }
      if (grdAdj) {
        conditions += ` AND grdAdj BETWEEN ?${paramIdx} AND ?${paramIdx + 1}`;
        bindings.push(grdAdj * 0.85, grdAdj * 1.15);
        paramIdx += 2;
      }

      // Replicate the MongoDB aggregation's computed fields in SQL
      const query = `
        SELECT
          account,
          addr1 || ', ' || addr2 || ', ' || addr3 AS address,
          hoodCode,
          sqFt,
          landValue,
          imprvVal,
          marketValue,
          xFeatures,
          imprvValNoXf,
          yrUpdated,
          cadAdj,
          cadDesc,
          cduAdj,
          cduDesc,
          grdAdj,
          grdDesc,
          CASE WHEN ${cadAdj} = 0 THEN 0.0
               ELSE ROUND((imprvValNoXf / cadAdj * ${cadAdj}) - imprvValNoXf, 2)
          END AS cadAdjust,
          CASE WHEN ${cduAdj} = 0 THEN 0.0
               ELSE ROUND((imprvValNoXf / cduAdj * ${cduAdj}) - imprvValNoXf, 2)
          END AS cduAdjust,
          CASE WHEN ${grdAdj} = 0 THEN 0.0
               ELSE ROUND((imprvValNoXf / grdAdj * ${grdAdj}) - imprvValNoXf, 2)
          END AS grdAdjust,
          ROUND(
            (CASE WHEN ${cadAdj} = 0 THEN 0.0 ELSE (imprvValNoXf / cadAdj * ${cadAdj}) - imprvValNoXf END)
            + (CASE WHEN ${cduAdj} = 0 THEN 0.0 ELSE (imprvValNoXf / cduAdj * ${cduAdj}) - imprvValNoXf END)
            + (CASE WHEN ${grdAdj} = 0 THEN 0.0 ELSE (imprvValNoXf / grdAdj * ${grdAdj}) - imprvValNoXf END)
            + imprvValNoXf,
            2
          ) AS adjImpValue,
          ROUND(
            ((CASE WHEN ${cadAdj} = 0 THEN 0.0 ELSE (imprvValNoXf / cadAdj * ${cadAdj}) - imprvValNoXf END)
            + (CASE WHEN ${cduAdj} = 0 THEN 0.0 ELSE (imprvValNoXf / cduAdj * ${cduAdj}) - imprvValNoXf END)
            + (CASE WHEN ${grdAdj} = 0 THEN 0.0 ELSE (imprvValNoXf / grdAdj * ${grdAdj}) - imprvValNoXf END)
            + imprvValNoXf) / sqFt,
            2
          ) AS adjSqFtValue
        FROM hcad
        WHERE ${conditions}
        ORDER BY adjSqFtValue ASC
        LIMIT 10
      `;

      const stmt = this.#db.prepare(query);
      const { results: documents } = await stmt.bind(...bindings).all();

      return { subjectProperty, comps: documents };
    } catch (err) {
      console.log(err);
      return this.#err();
    }
  }

  #err(details = null) {
    let errorResponse = {
      error: {
        status: 500,
        text: "Internal Server Error",
        description: "Unknown Error",
      },
    };
    if (details) errorResponse.error.details = details;
    return errorResponse;
  }
}
