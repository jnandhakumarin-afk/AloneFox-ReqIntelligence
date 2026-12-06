# Feature List

1. **Four-Way Requirement Classification**: Confirmed, Unclear, Missing Decisions, and Potential Conflicts.
2. **Evidence-Based Traceability**: Sentence & character-offset mapping (`evidenceMapper.js`) with interactive left-panel phrase highlighting.
3. **Multi-Provider AI & Deterministic Fallback**: Google Gemini (`gemini-4-hydrogen`), Adaption AI (`gemma-4-26b-a4b-it`), Hugging Face Inference, and Rule-Based Local NLP—never silently switching on error.
4. **Smart Clarification Question Generator**: Deduplicated questions sorted into Critical, High, Medium, and Low priority with one-click copy.
5. **13-Area Completeness Checker**: Transparent breakdown with an explicitly labeled indicative heuristic score.
6. **Human-in-the-Loop Validation**: Confirm, Edit, Reclassify, Reject/Restore, and Add Custom Requirements while keeping original AI output.
7. **15-Section Editable Project Brief**: Edit sections, add/remove custom sections, copy brief, export real PDF (`pdfkit`), and export JSON.
8. **Guest-Mode Project Management**: LocalStorage persistence, search, duplicate, delete, and validated JSON import.
