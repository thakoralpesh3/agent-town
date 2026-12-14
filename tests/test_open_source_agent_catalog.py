import json
from pathlib import Path
import unittest


class OpenSourceAgentCatalogTests(unittest.TestCase):
    def test_catalog_entries_are_metadata_only(self):
        catalog_path = Path(__file__).parents[1] / "docs" / "data" / "open_source_agents.json"
        catalog = json.loads(catalog_path.read_text(encoding="utf-8"))

        self.assertEqual(catalog["schema_version"], 1)
        self.assertFalse(catalog["runtime_enabled"])
        self.assertGreaterEqual(len(catalog["agents"]), 1)
        self.assertEqual(
            len({agent["id"] for agent in catalog["agents"]}),
            len(catalog["agents"]),
        )
        self.assertTrue(all(agent["url"].startswith("https://github.com/") for agent in catalog["agents"]))


if __name__ == "__main__":
    unittest.main()
