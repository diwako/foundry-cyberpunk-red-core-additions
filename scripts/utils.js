const DV_CACHE = new Map();
export class Utils {
  static getDistance(token, target) {
    if (token.document) token = token.document;
    if (target.document) target = target.document;

    let result = 0;
    if (typeof token.getCenterPoint === "function") {
      // v13+ (hopefully)
      const dist = canvas.grid.measurePath([
        token.getCenterPoint(),
        target.getCenterPoint(),
      ]);
      result =
        token.elevation == target.elevation
          ? dist.cost || dist.distance
          : dist.euclidean;
    } else {
      // v12
      const dist = canvas.grid.measurePath([
        token.object.center,
        target.object.center,
      ]);
      const elevationDiff = Math.abs(token.elevation - target.elevation);
      result =
        elevationDiff === 0
          ? dist.cost || dist.distance
          : Math.hypot(dist.euclidean, elevationDiff);
    }

    return Math.floor(result);
  }

  static async getDV(dvTable, dist) {
    let cachedData = DV_CACHE.get(dvTable);
    if (!cachedData) {
      // try to get imported table first
      let table = await game.tables.getName(dvTable);
      if (!table) {
        // after that try to get it from the default compendium packs
        const compendium = game.settings.get(
          game.system.id,
          "dvRollTableCompendium",
        );
        const pack =
          game.packs.get(compendium) || // what is configured in the system
          game.packs.get(`${game.system.id}.internal_dv-tables`); // fall back to the default pack

        const tableId = pack.index.getName(dvTable)?._id;
        if (!tableId) {
          console.log(
            `diwako-cpred-additions ===== No compendium (${pack.metadata.id} | ${pack.metadata.label}) table found => ${dvTable}`,
          );
          return -1;
        }
        table = await pack.getDocument(tableId);
      }
      console.log(`diwako-cpred-additions ===== Caching table ${dvTable}`);
      cachedData = { table, dvs: new Map() };
      DV_CACHE.set(dvTable, cachedData);
    }
    let dv = cachedData.dvs.get(dist);
    if (!dv) {
      const draw = await cachedData.table.getResultsForRoll(dist);
      if (!draw || draw.length === 0) {
        console.log(
          `diwako-cpred-additions ===== Could not draw from compendium table => ${cachedData.table.name}`,
        );
        return -1;
      }

      dv = parseInt(draw[0].description ?? draw[0].text);
      cachedData.dvs.set(dist, dv);
    }
    return dv;
  }

  static isResponsibleGM() {
    if (!game.user.isGM) return false;
    let activeGMs = game.users.filter((u) => u.active && u.isGM);
    return activeGMs.length > 0 && activeGMs[0]._id === game.user._id;
  }

  static async waitForDiceSoNice(message) {
    // Dice So Nice flags the message in its own createChatMessage hook; let that run first
    await null;
    if (game.dice3d && message._dice3danimating) {
      await game.dice3d.waitFor3DAnimationByMessageID(message.id);
    }
  }
}
