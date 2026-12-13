"""Unit tests for town.research_docs exporter."""
import csv
import io
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from town.models import Agent, Building, Company, JobRequisition, TownState
from town.research_docs import export_research_documents


class TestResearchDocsExporter(unittest.TestCase):
    def test_exports_csv_markdown_and_manifest(self):
        state = TownState(
            tick=42,
            timestamp="2026-12-11T00:00:00Z",
            agents=[
                Agent(
                    id="agent-001",
                    name="Ada Lovelace",
                    role="Quantum AI Researcher",
                    category="AI & Systems",
                    color="#00f0ff",
                    position=[0.0, 0.0, 0.0],
                    target=[0.0, 0.0, 0.0],
                    specialization="Quantum Compilers",
                    work_mode="RESEARCHING",
                    skills=["Quantum Gates", "Compilers"],
                    current_dream={
                        "title": "Zero-Latency Lattice",
                        "mood": "Lucid",
                        "subconscious_insight": "Use lock-free qubit routing",
                        "visual_scene": "Glowing crystal lattice",
                    },
                )
            ],
            buildings=[
                Building(
                    id="bldg-001",
                    name="Deep Neural Lab",
                    type="AI Research Lab",
                    position=[10.0, 5.0, 10.0],
                    size=[16.0, 20.0, 16.0],
                    color="#a855f7",
                    builder_id="agent-001",
                    builder_name="Ada Lovelace",
                    district="Quantum Science & University Campus",
                    active_projects=["neural_router.py"],
                )
            ],
            companies=[
                Company(
                    id="comp-001",
                    name="QuantumCore AI",
                    sector="AI & Systems",
                    mission="Advance neural alignment",
                    founder_id="agent-001",
                    founder_name="Ada Lovelace",
                    headquarters_id="bldg-001",
                    headquarters_name="Deep Neural Lab",
                    employees=["Ada Lovelace"],
                    valuation_tokens=500000,
                    products=["QCore Engine"],
                )
            ],
            job_requisitions=[
                JobRequisition(
                    id="job-req-0001",
                    role="Biotech Researcher",
                    category="Healthcare",
                    specialization="Nanomedicine",
                    urgency="HIGH",
                    requesting_company="QuantumCore AI",
                    requesting_building="Deep Neural Lab",
                    salary_offered=18000,
                    created_at_tick=40,
                    status="OPEN",
                )
            ],
        )

        written = {}

        def fake_write(path, content):
            written[path] = content

        with tempfile.TemporaryDirectory() as tmp:
            export_research_documents(state, fake_write, docs_data_dir=tmp)

            self.assertIn("RESEARCH_ARCHIVE.md", written)
            self.assertIn("research_docs/README.md", written)
            self.assertIn("research_docs/by_sector/ai_systems.md", written)
            self.assertIn("research_docs/by_work_mode/researching.md", written)
            self.assertIn("research_docs/by_district/quantum_science_university_campus.md", written)
            self.assertIn("research_docs/all_research_specialists.md", written)
            self.assertIn("Ada Lovelace", written["research_docs/by_sector/ai_systems.md"])
            self.assertIn("Deep Neural Lab", written["research_docs/by_district/quantum_science_university_campus.md"])

            cit_rows = list(csv.reader(io.StringIO(written["research_data/citizens_research.csv"])))
            self.assertEqual(len(cit_rows), 2)
            self.assertEqual(cit_rows[1][1], "Ada Lovelace")

            lab_rows = list(csv.reader(io.StringIO(written["research_data/facilities_labs.csv"])))
            self.assertEqual(len(lab_rows), 2)
            self.assertEqual(lab_rows[1][4], "YES")

            manifest = json.loads(written[os.path.join(tmp, "research_manifest.json")])
            self.assertEqual(manifest["counts"]["citizens"], 1)
            self.assertEqual(manifest["counts"]["researchers"], 1)
            self.assertEqual(manifest["counts"]["research_facilities"], 1)


if __name__ == "__main__":
    unittest.main()
