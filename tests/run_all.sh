#!/usr/bin/env bash
# Lance tous les tests headless : bash tests/run_all.sh
set -e
cd "$(dirname "$0")/.."
node scripts/gen-data.mjs
node scripts/gen-world.mjs
node tests/p0_types.mjs
node tests/legal_scan.mjs
npx tsx tests/p15_world.ts | tail -1
npx tsx tests/p1_battle.ts | tail -1
npx tsx tests/p1_boosts.ts
npx tsx tests/p2_overworld.ts
npx tsx tests/p3_slice.ts
npx tsx tests/p5_mechanics.ts
npx tsx tests/p6_data.ts
npx tsx tests/p7_world.ts
npx tsx tests/p8_models.ts
npx tsx tests/p9_nature.ts
npx tsx tests/p4_campaign.ts
echo "TOUS LES TESTS OK"
