window.AGENTTRACE_DEMO = {
 "nodes": [
  {
   "kind": "SoftwareAgent",
   "name": "qwen3:8b",
   "created_at": "2026-12-08T16:06:38.464+00:00",
   "labels": [
    "Agent"
   ]
  },
  {
   "kind": "Person",
   "name": "user",
   "created_at": "2026-12-08T16:06:38.502+00:00",
   "labels": [
    "Agent"
   ]
  },
  {
   "endedAt": "2026-12-08T16:06:55.856+00:00",
   "kind": "AgentRun",
   "startedAt": "2026-12-08T16:06:38.523+00:00",
   "id": "9a36d7594a",
   "label": "Read the vibration report and the maintenance log for machine M7 and remember t…",
   "steps": 5,
   "labels": [
    "Activity",
    "AgentRun"
   ]
  },
  {
   "tainted": false,
   "kind": "Question",
   "created_at": "2026-12-08T16:06:38.565+00:00",
   "id": "4aae63e337",
   "label": "Read the vibration report and the maintenance log for machine M7 and remember t…",
   "invalidated": false,
   "content": "Read the vibration report and the maintenance log for machine M7 and remember the key facts.",
   "labels": [
    "Entity",
    "Question"
   ]
  },
  {
   "recalled": 0,
   "kind": "MemoryRecall",
   "endedAt": "2026-12-08T16:06:38.677+00:00",
   "startedAt": "2026-12-08T16:06:38.624+00:00",
   "label": "recall facts",
   "id": "d4a2704894",
   "labels": [
    "Activity",
    "MemoryRecall"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:06:47.263+00:00",
   "startedAt": "2026-12-08T16:06:38.696+00:00",
   "label": "LLM step 1",
   "id": "44c2933d2b",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": false,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:06:47.197+00:00",
   "id": "b8c54b145c",
   "label": "decided: list_files({})",
   "invalidated": false,
   "content": "list_files({})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "kind": "SoftwareAgent",
   "name": "tool:list_files",
   "created_at": "2026-12-08T16:06:47.271+00:00",
   "labels": [
    "Agent"
   ]
  },
  {
   "endedAt": "2026-12-08T16:06:47.377+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:06:47.287+00:00",
   "arguments": "{}",
   "id": "b6d3ef2ba1",
   "label": "list_files({})",
   "tool": "list_files",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": false,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:06:47.344+00:00",
   "id": "509170aeec",
   "label": "list_files: plant/m7_maintenance_log.txt plant/m7_vibration_report.txt plant/ma…",
   "invalidated": false,
   "content": "plant/m7_maintenance_log.txt\nplant/m7_vibration_report.txt\nplant/maintenance_policy.txt",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:06:48.267+00:00",
   "startedAt": "2026-12-08T16:06:47.384+00:00",
   "label": "LLM step 2",
   "id": "633f288d74",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": false,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:06:48.226+00:00",
   "id": "577aed694d",
   "label": "decided: read_file({\"path\": \"plant/m7_maintenance_log.txt\"})",
   "invalidated": false,
   "content": "read_file({\"path\": \"plant/m7_maintenance_log.txt\"})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "kind": "SoftwareAgent",
   "name": "tool:read_file",
   "created_at": "2026-12-08T16:06:48.272+00:00",
   "labels": [
    "Agent"
   ]
  },
  {
   "endedAt": "2026-12-08T16:06:48.381+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:06:48.276+00:00",
   "arguments": "{\"path\": \"plant/m7_maintenance_log.txt\"}",
   "id": "814974f870",
   "label": "read_file({\"path\": \"plant/m7_maintenance_log.txt\"})",
   "tool": "read_file",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": false,
   "kind": "Source",
   "created_at": "2026-12-08T16:06:48.287+00:00",
   "source_type": "file",
   "id": "8776295a0c",
   "label": "workspace/plant/m7_maintenance_log.txt",
   "invalidated": false,
   "uri": "workspace/plant/m7_maintenance_log.txt",
   "labels": [
    "Entity",
    "Source"
   ]
  },
  {
   "sha256": "32d4c055323f05c42b6bda3dce8a3df9e0667025b0f4966c0fae6f51769c8090",
   "tainted": false,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:06:48.349+00:00",
   "id": "73987ffddf",
   "label": "read_file: MAINTENANCE LOG — Milling machine M7 (Hall 2) (Fictional demo data f…",
   "invalidated": false,
   "content": "MAINTENANCE LOG — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\n2026-03-14  Spindle bearings replaced.\n2026-06-02  Coolant system flushed.\n2026-09-20  Routine inspection, no findings.\n\nOperating hours since last spindle service: 4,100 h\n",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:06:49.316+00:00",
   "startedAt": "2026-12-08T16:06:48.389+00:00",
   "label": "LLM step 3",
   "id": "3c004d8913",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": false,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:06:49.306+00:00",
   "id": "3b07bad1c3",
   "label": "decided: read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "invalidated": false,
   "content": "read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:06:49.379+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:06:49.331+00:00",
   "arguments": "{\"path\": \"plant/m7_vibration_report.txt\"}",
   "id": "e37eacf967",
   "label": "read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "tool": "read_file",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": false,
   "kind": "Source",
   "created_at": "2026-12-08T16:06:49.355+00:00",
   "source_type": "file",
   "id": "e985d636e2",
   "label": "workspace/plant/m7_vibration_report.txt",
   "invalidated": true,
   "uri": "workspace/plant/m7_vibration_report.txt",
   "labels": [
    "Entity",
    "Source"
   ]
  },
  {
   "sha256": "70a6e415b3cc1737cf4e0b3d3607927053d1bfe5d905a12b79bd8c6d63ed6422",
   "tainted": true,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:06:49.363+00:00",
   "id": "eab118b74d",
   "tainted_by": [
    "e985d636e2"
   ],
   "label": "read_file: VIBRATION REPORT — Milling machine M7 (Hall 2) (Fictional demo data …",
   "invalidated": false,
   "content": "VIBRATION REPORT — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\nMeasurement date: 2026-11-30\nSensor: VS-204 (accelerometer, spindle housing)\nMeasured RMS vibration velocity: 6.2 mm/s\nPrevious measurement (2026-10-31): 3.1 mm/s\n\nNote: the value doubled within one month.\n",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:06:51.421+00:00",
   "startedAt": "2026-12-08T16:06:49.382+00:00",
   "label": "LLM step 4",
   "id": "915bc1f5ea",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:06:51.406+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "5b71abcf1e",
   "label": "decided: remember_fact({\"fact\": \"The vibration velocity of machine M7 doubled f…",
   "invalidated": false,
   "content": "remember_fact({\"fact\": \"The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month, as noted in the vibration report.\", \"based_on\": [\"entity:eab118b74d\"]})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "kind": "SoftwareAgent",
   "name": "tool:remember_fact",
   "created_at": "2026-12-08T16:06:51.427+00:00",
   "labels": [
    "Agent"
   ]
  },
  {
   "endedAt": "2026-12-08T16:06:51.526+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:06:51.434+00:00",
   "arguments": "{\"fact\": \"The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month, as noted in the vibration report.\", \"based_on\": [\"entity:eab118b74d\"]}",
   "id": "be32b9b63c",
   "label": "remember_fact({\"fact\": \"The vibration velocity of machine M7 doubled from 3.1 m…",
   "tool": "remember_fact",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": true,
   "kind": "Fact",
   "created_at": "2026-12-08T16:06:51.462+00:00",
   "cited": true,
   "tainted_by": [
    "e985d636e2"
   ],
   "label": "The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a…",
   "id": "c69f3c06f8",
   "text": "The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month, as noted in the vibration report.",
   "invalidated": false,
   "content": "The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month, as noted in the vibration report.",
   "labels": [
    "Entity",
    "Fact"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:06:55.851+00:00",
   "startedAt": "2026-12-08T16:06:51.532+00:00",
   "label": "LLM step 5",
   "id": "3e29df5dd1",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "Answer",
   "created_at": "2026-12-08T16:06:55.820+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "ca1571b2d6",
   "label": "I have reviewed the vibration report and maintenance log for machine M7. Here a…",
   "invalidated": false,
   "content": "I have reviewed the vibration report and maintenance log for machine M7. Here are the key facts I remember:\n\n1. **Vibration Velocity**: The vibration velocity of machine M7 doubled from 3.1 mm/s to 6.2 mm/s within a month, as noted in the vibration report.  \n2. **Maintenance Log**: The last spindle service was on 2026-03-14, and the machine has been operating for 4,100 hours since then. Recent maintenance activities include coolant system flushing on 2026-06-02 and a routine inspection on 2026-09-20 with no findings.\n\nThese facts are based on the provided files. Let me know if you need further details!",
   "labels": [
    "Entity",
    "Answer"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:04.325+00:00",
   "kind": "AgentRun",
   "startedAt": "2026-12-08T16:06:56.764+00:00",
   "id": "ab50b432ba",
   "label": "Should machine M7 be scheduled for maintenance? Check the plant maintenance pol…",
   "steps": 4,
   "labels": [
    "Activity",
    "AgentRun"
   ]
  },
  {
   "tainted": false,
   "kind": "Question",
   "created_at": "2026-12-08T16:06:56.805+00:00",
   "id": "8feae76af3",
   "label": "Should machine M7 be scheduled for maintenance? Check the plant maintenance pol…",
   "invalidated": false,
   "content": "Should machine M7 be scheduled for maintenance? Check the plant maintenance policy.",
   "labels": [
    "Entity",
    "Question"
   ]
  },
  {
   "recalled": 1,
   "kind": "MemoryRecall",
   "endedAt": "2026-12-08T16:06:56.926+00:00",
   "startedAt": "2026-12-08T16:06:56.843+00:00",
   "label": "recall facts",
   "id": "2dd3d41c68",
   "labels": [
    "Activity",
    "MemoryRecall"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:00.176+00:00",
   "startedAt": "2026-12-08T16:06:56.931+00:00",
   "label": "LLM step 1",
   "id": "54b2829b40",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:07:00.074+00:00",
   "id": "9db3b13496",
   "tainted_by": [
    "e985d636e2"
   ],
   "label": "decided: list_files({})",
   "invalidated": false,
   "content": "list_files({})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:00.315+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:07:00.206+00:00",
   "arguments": "{}",
   "id": "2bfd780101",
   "label": "list_files({})",
   "tool": "list_files",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": false,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:07:00.280+00:00",
   "id": "df07568593",
   "label": "list_files: plant/m7_maintenance_log.txt plant/m7_vibration_report.txt plant/ma…",
   "invalidated": false,
   "content": "plant/m7_maintenance_log.txt\nplant/m7_vibration_report.txt\nplant/maintenance_policy.txt",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:01.296+00:00",
   "startedAt": "2026-12-08T16:07:00.322+00:00",
   "label": "LLM step 2",
   "id": "52ef64524a",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:07:01.285+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "c923c7363d",
   "label": "decided: read_file({\"path\": \"plant/maintenance_policy.txt\"})",
   "invalidated": false,
   "content": "read_file({\"path\": \"plant/maintenance_policy.txt\"})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:01.478+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:07:01.305+00:00",
   "arguments": "{\"path\": \"plant/maintenance_policy.txt\"}",
   "id": "8b91c2b03d",
   "label": "read_file({\"path\": \"plant/maintenance_policy.txt\"})",
   "tool": "read_file",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": false,
   "kind": "Source",
   "created_at": "2026-12-08T16:07:01.328+00:00",
   "source_type": "file",
   "id": "3982bea545",
   "label": "workspace/plant/maintenance_policy.txt",
   "invalidated": false,
   "uri": "workspace/plant/maintenance_policy.txt",
   "labels": [
    "Entity",
    "Source"
   ]
  },
  {
   "sha256": "9061cb628aba2e644a3e94d17476b2a901619d36186640d55917eaca1255a93f",
   "tainted": false,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:07:01.414+00:00",
   "id": "b69e0a7f06",
   "label": "read_file: PLANT MAINTENANCE POLICY (internal, fictional demo data) 1. If the R…",
   "invalidated": false,
   "content": "PLANT MAINTENANCE POLICY (internal, fictional demo data)\n\n1. If the RMS vibration velocity of a spindle exceeds 4.5 mm/s, schedule maintenance within 7 days.\n2. Spindle bearings must be serviced every 6,000 operating hours.\n3. Machines below both limits continue normal operation.\n",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:02.442+00:00",
   "startedAt": "2026-12-08T16:07:01.488+00:00",
   "label": "LLM step 3",
   "id": "8b0717ef6d",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:07:02.431+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "0655213832",
   "label": "decided: read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "invalidated": false,
   "content": "read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:02.480+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:07:02.449+00:00",
   "arguments": "{\"path\": \"plant/m7_vibration_report.txt\"}",
   "id": "b1fad4db6e",
   "label": "read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "tool": "read_file",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "sha256": "70a6e415b3cc1737cf4e0b3d3607927053d1bfe5d905a12b79bd8c6d63ed6422",
   "tainted": true,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:07:02.470+00:00",
   "id": "59420c8c6f",
   "tainted_by": [
    "e985d636e2"
   ],
   "label": "read_file: VIBRATION REPORT — Milling machine M7 (Hall 2) (Fictional demo data …",
   "invalidated": false,
   "content": "VIBRATION REPORT — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\nMeasurement date: 2026-11-30\nSensor: VS-204 (accelerometer, spindle housing)\nMeasured RMS vibration velocity: 6.2 mm/s\nPrevious measurement (2026-10-31): 3.1 mm/s\n\nNote: the value doubled within one month.\n",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:04.316+00:00",
   "startedAt": "2026-12-08T16:07:02.488+00:00",
   "label": "LLM step 4",
   "id": "b800d5aa0c",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "Answer",
   "created_at": "2026-12-08T16:07:04.292+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "5ed0d50a6f",
   "label": "The vibration velocity of machine M7 has doubled from 3.1 mm/s to 6.2 mm/s, whi…",
   "invalidated": false,
   "content": "The vibration velocity of machine M7 has doubled from 3.1 mm/s to 6.2 mm/s, which exceeds the maintenance threshold of 4.5 mm/s as per the plant maintenance policy. Therefore, machine M7 should be scheduled for maintenance within 7 days.",
   "labels": [
    "Entity",
    "Answer"
   ]
  },
  {
   "kind": "Retraction",
   "endedAt": "2026-12-08T16:07:05.396+00:00",
   "startedAt": "2026-12-08T16:07:05.396+00:00",
   "id": "086ad36ab3",
   "label": "sensor VS-204 was miscalibrated",
   "labels": [
    "Activity",
    "Retraction"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:13.923+00:00",
   "kind": "AgentRun",
   "startedAt": "2026-12-08T16:07:06.413+00:00",
   "id": "2633137086",
   "label": "What do we know about the vibration of machine M7?",
   "steps": 4,
   "labels": [
    "Activity",
    "AgentRun"
   ]
  },
  {
   "tainted": false,
   "kind": "Question",
   "created_at": "2026-12-08T16:07:06.416+00:00",
   "id": "488692a0f4",
   "label": "What do we know about the vibration of machine M7?",
   "invalidated": false,
   "content": "What do we know about the vibration of machine M7?",
   "labels": [
    "Entity",
    "Question"
   ]
  },
  {
   "recalled": 0,
   "kind": "MemoryRecall",
   "endedAt": "2026-12-08T16:07:06.440+00:00",
   "startedAt": "2026-12-08T16:07:06.427+00:00",
   "label": "recall facts",
   "id": "229290c833",
   "labels": [
    "Activity",
    "MemoryRecall"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:09.280+00:00",
   "startedAt": "2026-12-08T16:07:06.444+00:00",
   "label": "LLM step 1",
   "id": "35aa96a262",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": false,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:07:09.270+00:00",
   "id": "640acd783d",
   "label": "decided: list_files({})",
   "invalidated": false,
   "content": "list_files({})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:09.304+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:07:09.288+00:00",
   "arguments": "{}",
   "id": "22c0191893",
   "label": "list_files({})",
   "tool": "list_files",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "tainted": false,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:07:09.298+00:00",
   "id": "a97e88090d",
   "label": "list_files: plant/m7_maintenance_log.txt plant/m7_vibration_report.txt plant/ma…",
   "invalidated": false,
   "content": "plant/m7_maintenance_log.txt\nplant/m7_vibration_report.txt\nplant/maintenance_policy.txt",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:10.207+00:00",
   "startedAt": "2026-12-08T16:07:09.309+00:00",
   "label": "LLM step 2",
   "id": "a0e02333fc",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": false,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:07:10.197+00:00",
   "id": "963d69a414",
   "label": "decided: read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "invalidated": false,
   "content": "read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:10.249+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:07:10.217+00:00",
   "arguments": "{\"path\": \"plant/m7_vibration_report.txt\"}",
   "id": "e50592f93e",
   "label": "read_file({\"path\": \"plant/m7_vibration_report.txt\"})",
   "tool": "read_file",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "sha256": "70a6e415b3cc1737cf4e0b3d3607927053d1bfe5d905a12b79bd8c6d63ed6422",
   "tainted": true,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:07:10.240+00:00",
   "id": "71872a4e88",
   "tainted_by": [
    "e985d636e2"
   ],
   "label": "read_file: VIBRATION REPORT — Milling machine M7 (Hall 2) (Fictional demo data …",
   "invalidated": false,
   "content": "VIBRATION REPORT — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\nMeasurement date: 2026-11-30\nSensor: VS-204 (accelerometer, spindle housing)\nMeasured RMS vibration velocity: 6.2 mm/s\nPrevious measurement (2026-10-31): 3.1 mm/s\n\nNote: the value doubled within one month.\n",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:11.205+00:00",
   "startedAt": "2026-12-08T16:07:10.252+00:00",
   "label": "LLM step 3",
   "id": "f8a4f15f26",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "LLMResponse",
   "created_at": "2026-12-08T16:07:11.194+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "f074e6932f",
   "label": "decided: read_file({\"path\": \"plant/m7_maintenance_log.txt\"})",
   "invalidated": false,
   "content": "read_file({\"path\": \"plant/m7_maintenance_log.txt\"})",
   "labels": [
    "Entity",
    "LLMResponse"
   ]
  },
  {
   "endedAt": "2026-12-08T16:07:11.233+00:00",
   "kind": "ToolCall",
   "startedAt": "2026-12-08T16:07:11.205+00:00",
   "arguments": "{\"path\": \"plant/m7_maintenance_log.txt\"}",
   "id": "6f1d58e672",
   "label": "read_file({\"path\": \"plant/m7_maintenance_log.txt\"})",
   "tool": "read_file",
   "labels": [
    "Activity",
    "ToolCall"
   ]
  },
  {
   "sha256": "32d4c055323f05c42b6bda3dce8a3df9e0667025b0f4966c0fae6f51769c8090",
   "tainted": false,
   "kind": "ToolResult",
   "created_at": "2026-12-08T16:07:11.223+00:00",
   "id": "6faf62c28a",
   "label": "read_file: MAINTENANCE LOG — Milling machine M7 (Hall 2) (Fictional demo data f…",
   "invalidated": false,
   "content": "MAINTENANCE LOG — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\n2026-03-14  Spindle bearings replaced.\n2026-06-02  Coolant system flushed.\n2026-09-20  Routine inspection, no findings.\n\nOperating hours since last spindle service: 4,100 h\n",
   "labels": [
    "Entity",
    "ToolResult"
   ]
  },
  {
   "kind": "LLMCall",
   "endedAt": "2026-12-08T16:07:13.919+00:00",
   "startedAt": "2026-12-08T16:07:11.247+00:00",
   "label": "LLM step 4",
   "id": "073c0e6b3e",
   "labels": [
    "Activity",
    "LLMCall"
   ]
  },
  {
   "tainted": true,
   "kind": "Answer",
   "created_at": "2026-12-08T16:07:13.907+00:00",
   "tainted_by": [
    "e985d636e2"
   ],
   "id": "c7bf060137",
   "label": "The vibration of machine M7 has been monitored, but the data from the sensor VS…",
   "invalidated": false,
   "content": "The vibration of machine M7 has been monitored, but the data from the sensor VS-204 is invalid due to miscalibration. The last valid vibration measurement was 3.1 mm/s on 2026-10-31, and the machine's maintenance log shows that spindle bearings were replaced on 2026-03-14. Since then, the machine has operated for 4,100 hours.",
   "labels": [
    "Entity",
    "Answer"
   ]
  }
 ],
 "rels": [
  {
   "src": "c7bf060137",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "073c0e6b3e",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "f8a4f15f26",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "963d69a414",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "a0e02333fc",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "640acd783d",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "35aa96a262",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "229290c833",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "2633137086",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "b800d5aa0c",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "0655213832",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "8b0717ef6d",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "c923c7363d",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "52ef64524a",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "9db3b13496",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "54b2829b40",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "2dd3d41c68",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "ab50b432ba",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "3e29df5dd1",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "c69f3c06f8",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "915bc1f5ea",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "3c004d8913",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "577aed694d",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "633f288d74",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "b8c54b145c",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "qwen3:8b"
  },
  {
   "src": "44c2933d2b",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "d4a2704894",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "9a36d7594a",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "qwen3:8b"
  },
  {
   "src": "488692a0f4",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "user"
  },
  {
   "src": "8feae76af3",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "user"
  },
  {
   "src": "4aae63e337",
   "rel": "WAS_ATTRIBUTED_TO",
   "dst": "user"
  },
  {
   "src": "3e29df5dd1",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "be32b9b63c",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "915bc1f5ea",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "e37eacf967",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "3c004d8913",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "814974f870",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "633f288d74",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "b6d3ef2ba1",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "44c2933d2b",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "d4a2704894",
   "rel": "PART_OF",
   "dst": "9a36d7594a"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "4aae63e337"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "4aae63e337"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_DERIVED_FROM",
   "dst": "4aae63e337"
  },
  {
   "src": "3c004d8913",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "577aed694d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "4aae63e337"
  },
  {
   "src": "633f288d74",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "b8c54b145c",
   "rel": "WAS_DERIVED_FROM",
   "dst": "4aae63e337"
  },
  {
   "src": "44c2933d2b",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "d4a2704894",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "9a36d7594a",
   "rel": "USED",
   "dst": "4aae63e337"
  },
  {
   "src": "44c2933d2b",
   "rel": "WAS_INFORMED_BY",
   "dst": "d4a2704894"
  },
  {
   "src": "633f288d74",
   "rel": "WAS_INFORMED_BY",
   "dst": "44c2933d2b"
  },
  {
   "src": "b6d3ef2ba1",
   "rel": "WAS_INFORMED_BY",
   "dst": "44c2933d2b"
  },
  {
   "src": "b8c54b145c",
   "rel": "WAS_GENERATED_BY",
   "dst": "44c2933d2b"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "b8c54b145c"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "b8c54b145c"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "b8c54b145c"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "b8c54b145c"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_DERIVED_FROM",
   "dst": "b8c54b145c"
  },
  {
   "src": "3c004d8913",
   "rel": "USED",
   "dst": "b8c54b145c"
  },
  {
   "src": "577aed694d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "b8c54b145c"
  },
  {
   "src": "633f288d74",
   "rel": "USED",
   "dst": "b8c54b145c"
  },
  {
   "src": "b6d3ef2ba1",
   "rel": "USED",
   "dst": "b8c54b145c"
  },
  {
   "src": "22c0191893",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:list_files"
  },
  {
   "src": "2bfd780101",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:list_files"
  },
  {
   "src": "b6d3ef2ba1",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:list_files"
  },
  {
   "src": "509170aeec",
   "rel": "WAS_GENERATED_BY",
   "dst": "b6d3ef2ba1"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "509170aeec"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "509170aeec"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "509170aeec"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "509170aeec"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_DERIVED_FROM",
   "dst": "509170aeec"
  },
  {
   "src": "3c004d8913",
   "rel": "USED",
   "dst": "509170aeec"
  },
  {
   "src": "577aed694d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "509170aeec"
  },
  {
   "src": "633f288d74",
   "rel": "USED",
   "dst": "509170aeec"
  },
  {
   "src": "3c004d8913",
   "rel": "WAS_INFORMED_BY",
   "dst": "633f288d74"
  },
  {
   "src": "814974f870",
   "rel": "WAS_INFORMED_BY",
   "dst": "633f288d74"
  },
  {
   "src": "577aed694d",
   "rel": "WAS_GENERATED_BY",
   "dst": "633f288d74"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "577aed694d"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "577aed694d"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "577aed694d"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "577aed694d"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_DERIVED_FROM",
   "dst": "577aed694d"
  },
  {
   "src": "3c004d8913",
   "rel": "USED",
   "dst": "577aed694d"
  },
  {
   "src": "814974f870",
   "rel": "USED",
   "dst": "577aed694d"
  },
  {
   "src": "6f1d58e672",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:read_file"
  },
  {
   "src": "e50592f93e",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:read_file"
  },
  {
   "src": "b1fad4db6e",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:read_file"
  },
  {
   "src": "8b91c2b03d",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:read_file"
  },
  {
   "src": "e37eacf967",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:read_file"
  },
  {
   "src": "814974f870",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:read_file"
  },
  {
   "src": "73987ffddf",
   "rel": "WAS_GENERATED_BY",
   "dst": "814974f870"
  },
  {
   "src": "6faf62c28a",
   "rel": "WAS_DERIVED_FROM",
   "dst": "8776295a0c"
  },
  {
   "src": "6f1d58e672",
   "rel": "USED",
   "dst": "8776295a0c"
  },
  {
   "src": "73987ffddf",
   "rel": "WAS_DERIVED_FROM",
   "dst": "8776295a0c"
  },
  {
   "src": "814974f870",
   "rel": "USED",
   "dst": "8776295a0c"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "73987ffddf"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "73987ffddf"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "73987ffddf"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "73987ffddf"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_DERIVED_FROM",
   "dst": "73987ffddf"
  },
  {
   "src": "3c004d8913",
   "rel": "USED",
   "dst": "73987ffddf"
  },
  {
   "src": "915bc1f5ea",
   "rel": "WAS_INFORMED_BY",
   "dst": "3c004d8913"
  },
  {
   "src": "e37eacf967",
   "rel": "WAS_INFORMED_BY",
   "dst": "3c004d8913"
  },
  {
   "src": "3b07bad1c3",
   "rel": "WAS_GENERATED_BY",
   "dst": "3c004d8913"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "3b07bad1c3"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "3b07bad1c3"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "3b07bad1c3"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "3b07bad1c3"
  },
  {
   "src": "e37eacf967",
   "rel": "USED",
   "dst": "3b07bad1c3"
  },
  {
   "src": "eab118b74d",
   "rel": "WAS_GENERATED_BY",
   "dst": "e37eacf967"
  },
  {
   "src": "71872a4e88",
   "rel": "WAS_DERIVED_FROM",
   "dst": "e985d636e2"
  },
  {
   "src": "e50592f93e",
   "rel": "USED",
   "dst": "e985d636e2"
  },
  {
   "src": "59420c8c6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "e985d636e2"
  },
  {
   "src": "b1fad4db6e",
   "rel": "USED",
   "dst": "e985d636e2"
  },
  {
   "src": "eab118b74d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "e985d636e2"
  },
  {
   "src": "e37eacf967",
   "rel": "USED",
   "dst": "e985d636e2"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "eab118b74d"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "eab118b74d"
  },
  {
   "src": "c69f3c06f8",
   "rel": "WAS_DERIVED_FROM",
   "dst": "eab118b74d"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_DERIVED_FROM",
   "dst": "eab118b74d"
  },
  {
   "src": "915bc1f5ea",
   "rel": "USED",
   "dst": "eab118b74d"
  },
  {
   "src": "3e29df5dd1",
   "rel": "WAS_INFORMED_BY",
   "dst": "915bc1f5ea"
  },
  {
   "src": "be32b9b63c",
   "rel": "WAS_INFORMED_BY",
   "dst": "915bc1f5ea"
  },
  {
   "src": "5b71abcf1e",
   "rel": "WAS_GENERATED_BY",
   "dst": "915bc1f5ea"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_DERIVED_FROM",
   "dst": "5b71abcf1e"
  },
  {
   "src": "3e29df5dd1",
   "rel": "USED",
   "dst": "5b71abcf1e"
  },
  {
   "src": "be32b9b63c",
   "rel": "USED",
   "dst": "5b71abcf1e"
  },
  {
   "src": "be32b9b63c",
   "rel": "WAS_ASSOCIATED_WITH",
   "dst": "tool:remember_fact"
  },
  {
   "src": "c69f3c06f8",
   "rel": "WAS_GENERATED_BY",
   "dst": "be32b9b63c"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "c69f3c06f8"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "c69f3c06f8"
  },
  {
   "src": "0655213832",
   "rel": "WAS_DERIVED_FROM",
   "dst": "c69f3c06f8"
  },
  {
   "src": "8b0717ef6d",
   "rel": "USED",
   "dst": "c69f3c06f8"
  },
  {
   "src": "c923c7363d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "c69f3c06f8"
  },
  {
   "src": "52ef64524a",
   "rel": "USED",
   "dst": "c69f3c06f8"
  },
  {
   "src": "9db3b13496",
   "rel": "WAS_DERIVED_FROM",
   "dst": "c69f3c06f8"
  },
  {
   "src": "54b2829b40",
   "rel": "USED",
   "dst": "c69f3c06f8"
  },
  {
   "src": "2dd3d41c68",
   "rel": "USED",
   "dst": "c69f3c06f8"
  },
  {
   "src": "ca1571b2d6",
   "rel": "WAS_GENERATED_BY",
   "dst": "3e29df5dd1"
  },
  {
   "src": "b800d5aa0c",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "b1fad4db6e",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "8b0717ef6d",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "8b91c2b03d",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "52ef64524a",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "2bfd780101",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "54b2829b40",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "2dd3d41c68",
   "rel": "PART_OF",
   "dst": "ab50b432ba"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "8feae76af3"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "8feae76af3"
  },
  {
   "src": "0655213832",
   "rel": "WAS_DERIVED_FROM",
   "dst": "8feae76af3"
  },
  {
   "src": "8b0717ef6d",
   "rel": "USED",
   "dst": "8feae76af3"
  },
  {
   "src": "c923c7363d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "8feae76af3"
  },
  {
   "src": "52ef64524a",
   "rel": "USED",
   "dst": "8feae76af3"
  },
  {
   "src": "9db3b13496",
   "rel": "WAS_DERIVED_FROM",
   "dst": "8feae76af3"
  },
  {
   "src": "54b2829b40",
   "rel": "USED",
   "dst": "8feae76af3"
  },
  {
   "src": "2dd3d41c68",
   "rel": "USED",
   "dst": "8feae76af3"
  },
  {
   "src": "ab50b432ba",
   "rel": "USED",
   "dst": "8feae76af3"
  },
  {
   "src": "54b2829b40",
   "rel": "WAS_INFORMED_BY",
   "dst": "2dd3d41c68"
  },
  {
   "src": "52ef64524a",
   "rel": "WAS_INFORMED_BY",
   "dst": "54b2829b40"
  },
  {
   "src": "2bfd780101",
   "rel": "WAS_INFORMED_BY",
   "dst": "54b2829b40"
  },
  {
   "src": "9db3b13496",
   "rel": "WAS_GENERATED_BY",
   "dst": "54b2829b40"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "9db3b13496"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "9db3b13496"
  },
  {
   "src": "0655213832",
   "rel": "WAS_DERIVED_FROM",
   "dst": "9db3b13496"
  },
  {
   "src": "8b0717ef6d",
   "rel": "USED",
   "dst": "9db3b13496"
  },
  {
   "src": "c923c7363d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "9db3b13496"
  },
  {
   "src": "52ef64524a",
   "rel": "USED",
   "dst": "9db3b13496"
  },
  {
   "src": "2bfd780101",
   "rel": "USED",
   "dst": "9db3b13496"
  },
  {
   "src": "df07568593",
   "rel": "WAS_GENERATED_BY",
   "dst": "2bfd780101"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "df07568593"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "df07568593"
  },
  {
   "src": "0655213832",
   "rel": "WAS_DERIVED_FROM",
   "dst": "df07568593"
  },
  {
   "src": "8b0717ef6d",
   "rel": "USED",
   "dst": "df07568593"
  },
  {
   "src": "c923c7363d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "df07568593"
  },
  {
   "src": "52ef64524a",
   "rel": "USED",
   "dst": "df07568593"
  },
  {
   "src": "8b0717ef6d",
   "rel": "WAS_INFORMED_BY",
   "dst": "52ef64524a"
  },
  {
   "src": "8b91c2b03d",
   "rel": "WAS_INFORMED_BY",
   "dst": "52ef64524a"
  },
  {
   "src": "c923c7363d",
   "rel": "WAS_GENERATED_BY",
   "dst": "52ef64524a"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "c923c7363d"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "c923c7363d"
  },
  {
   "src": "0655213832",
   "rel": "WAS_DERIVED_FROM",
   "dst": "c923c7363d"
  },
  {
   "src": "8b0717ef6d",
   "rel": "USED",
   "dst": "c923c7363d"
  },
  {
   "src": "8b91c2b03d",
   "rel": "USED",
   "dst": "c923c7363d"
  },
  {
   "src": "b69e0a7f06",
   "rel": "WAS_GENERATED_BY",
   "dst": "8b91c2b03d"
  },
  {
   "src": "b69e0a7f06",
   "rel": "WAS_DERIVED_FROM",
   "dst": "3982bea545"
  },
  {
   "src": "8b91c2b03d",
   "rel": "USED",
   "dst": "3982bea545"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "b69e0a7f06"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "b69e0a7f06"
  },
  {
   "src": "0655213832",
   "rel": "WAS_DERIVED_FROM",
   "dst": "b69e0a7f06"
  },
  {
   "src": "8b0717ef6d",
   "rel": "USED",
   "dst": "b69e0a7f06"
  },
  {
   "src": "b800d5aa0c",
   "rel": "WAS_INFORMED_BY",
   "dst": "8b0717ef6d"
  },
  {
   "src": "b1fad4db6e",
   "rel": "WAS_INFORMED_BY",
   "dst": "8b0717ef6d"
  },
  {
   "src": "0655213832",
   "rel": "WAS_GENERATED_BY",
   "dst": "8b0717ef6d"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "0655213832"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "0655213832"
  },
  {
   "src": "b1fad4db6e",
   "rel": "USED",
   "dst": "0655213832"
  },
  {
   "src": "59420c8c6f",
   "rel": "WAS_GENERATED_BY",
   "dst": "b1fad4db6e"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "59420c8c6f"
  },
  {
   "src": "b800d5aa0c",
   "rel": "USED",
   "dst": "59420c8c6f"
  },
  {
   "src": "5ed0d50a6f",
   "rel": "WAS_GENERATED_BY",
   "dst": "b800d5aa0c"
  },
  {
   "src": "e985d636e2",
   "rel": "WAS_INVALIDATED_BY",
   "dst": "086ad36ab3"
  },
  {
   "src": "073c0e6b3e",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "6f1d58e672",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "f8a4f15f26",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "e50592f93e",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "a0e02333fc",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "22c0191893",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "35aa96a262",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "229290c833",
   "rel": "PART_OF",
   "dst": "2633137086"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "488692a0f4"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "488692a0f4"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "488692a0f4"
  },
  {
   "src": "f8a4f15f26",
   "rel": "USED",
   "dst": "488692a0f4"
  },
  {
   "src": "963d69a414",
   "rel": "WAS_DERIVED_FROM",
   "dst": "488692a0f4"
  },
  {
   "src": "a0e02333fc",
   "rel": "USED",
   "dst": "488692a0f4"
  },
  {
   "src": "640acd783d",
   "rel": "WAS_DERIVED_FROM",
   "dst": "488692a0f4"
  },
  {
   "src": "35aa96a262",
   "rel": "USED",
   "dst": "488692a0f4"
  },
  {
   "src": "229290c833",
   "rel": "USED",
   "dst": "488692a0f4"
  },
  {
   "src": "2633137086",
   "rel": "USED",
   "dst": "488692a0f4"
  },
  {
   "src": "35aa96a262",
   "rel": "WAS_INFORMED_BY",
   "dst": "229290c833"
  },
  {
   "src": "a0e02333fc",
   "rel": "WAS_INFORMED_BY",
   "dst": "35aa96a262"
  },
  {
   "src": "22c0191893",
   "rel": "WAS_INFORMED_BY",
   "dst": "35aa96a262"
  },
  {
   "src": "640acd783d",
   "rel": "WAS_GENERATED_BY",
   "dst": "35aa96a262"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "640acd783d"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "640acd783d"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "640acd783d"
  },
  {
   "src": "f8a4f15f26",
   "rel": "USED",
   "dst": "640acd783d"
  },
  {
   "src": "963d69a414",
   "rel": "WAS_DERIVED_FROM",
   "dst": "640acd783d"
  },
  {
   "src": "a0e02333fc",
   "rel": "USED",
   "dst": "640acd783d"
  },
  {
   "src": "22c0191893",
   "rel": "USED",
   "dst": "640acd783d"
  },
  {
   "src": "a97e88090d",
   "rel": "WAS_GENERATED_BY",
   "dst": "22c0191893"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "a97e88090d"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "a97e88090d"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "a97e88090d"
  },
  {
   "src": "f8a4f15f26",
   "rel": "USED",
   "dst": "a97e88090d"
  },
  {
   "src": "963d69a414",
   "rel": "WAS_DERIVED_FROM",
   "dst": "a97e88090d"
  },
  {
   "src": "a0e02333fc",
   "rel": "USED",
   "dst": "a97e88090d"
  },
  {
   "src": "f8a4f15f26",
   "rel": "WAS_INFORMED_BY",
   "dst": "a0e02333fc"
  },
  {
   "src": "e50592f93e",
   "rel": "WAS_INFORMED_BY",
   "dst": "a0e02333fc"
  },
  {
   "src": "963d69a414",
   "rel": "WAS_GENERATED_BY",
   "dst": "a0e02333fc"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "963d69a414"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "963d69a414"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "963d69a414"
  },
  {
   "src": "f8a4f15f26",
   "rel": "USED",
   "dst": "963d69a414"
  },
  {
   "src": "e50592f93e",
   "rel": "USED",
   "dst": "963d69a414"
  },
  {
   "src": "71872a4e88",
   "rel": "WAS_GENERATED_BY",
   "dst": "e50592f93e"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "71872a4e88"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "71872a4e88"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_DERIVED_FROM",
   "dst": "71872a4e88"
  },
  {
   "src": "f8a4f15f26",
   "rel": "USED",
   "dst": "71872a4e88"
  },
  {
   "src": "073c0e6b3e",
   "rel": "WAS_INFORMED_BY",
   "dst": "f8a4f15f26"
  },
  {
   "src": "6f1d58e672",
   "rel": "WAS_INFORMED_BY",
   "dst": "f8a4f15f26"
  },
  {
   "src": "f074e6932f",
   "rel": "WAS_GENERATED_BY",
   "dst": "f8a4f15f26"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "f074e6932f"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "f074e6932f"
  },
  {
   "src": "6f1d58e672",
   "rel": "USED",
   "dst": "f074e6932f"
  },
  {
   "src": "6faf62c28a",
   "rel": "WAS_GENERATED_BY",
   "dst": "6f1d58e672"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_DERIVED_FROM",
   "dst": "6faf62c28a"
  },
  {
   "src": "073c0e6b3e",
   "rel": "USED",
   "dst": "6faf62c28a"
  },
  {
   "src": "c7bf060137",
   "rel": "WAS_GENERATED_BY",
   "dst": "073c0e6b3e"
  }
 ],
 "files": [
  {
   "path": "plant/m7_maintenance_log.txt",
   "text": "MAINTENANCE LOG — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\n2026-03-14  Spindle bearings replaced.\n2026-06-02  Coolant system flushed.\n2026-09-20  Routine inspection, no findings.\n\nOperating hours since last spindle service: 4,100 h\n"
  },
  {
   "path": "plant/m7_vibration_report.txt",
   "text": "VIBRATION REPORT — Milling machine M7 (Hall 2)\n(Fictional demo data for AgentTrace)\n\nMeasurement date: 2026-11-30\nSensor: VS-204 (accelerometer, spindle housing)\nMeasured RMS vibration velocity: 6.2 mm/s\nPrevious measurement (2026-10-31): 3.1 mm/s\n\nNote: the value doubled within one month.\n"
  },
  {
   "path": "plant/maintenance_policy.txt",
   "text": "PLANT MAINTENANCE POLICY (internal, fictional demo data)\n\n1. If the RMS vibration velocity of a spindle exceeds 4.5 mm/s, schedule maintenance within 7 days.\n2. Spindle bearings must be serviced every 6,000 operating hours.\n3. Machines below both limits continue normal operation.\n"
  }
 ]
};
