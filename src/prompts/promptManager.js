export class PromptManager {
  constructor(logger) {
    this.logger = logger;
  }

  // Stage 1: Basic College Information
  basicProfilePrompt(collegeName) {
    return `For ${collegeName}, provide ONLY the following in structured format:

Website URL:
State:
District:
City:
Courses Provided:

Rules:
- Return ONLY official information from verified sources
- If information is not available, return "null"
- No explanations, descriptions, or additional text
- Do not guess or hallucinate
- Use the most current official data`;
  }

  // Stage 2: Principal Details
  principalPrompt(collegeName) {
    return `For ${collegeName}, find and provide ONLY principal/head details:

Principal/Head Name:
Email Address:
Phone Number:

Note: The position might be called:
- Principal
- Director
- Head of Institution
- Chairperson
- Head

Rules:
- Use official/institutional email and phone numbers only
- If unavailable, return "null"
- No explanations or descriptions
- Return most current official information`;
  }

  // Stage 3: Placement Cell Details (Hardest in India)
  placementPrompt(collegeName) {
    return `For ${collegeName}, find ONLY placement/training contact details:

Placement Coordinator/Officer Name:
Email Address:
Phone Number:

Note: This position might be called:
- Training and Placement Officer (TPO)
- Placement Coordinator
- Placement Cell
- Career Development Officer
- Corporate Relations Officer
- Industry Relations Officer
- Campus Recruitment Cell

Rules:
- Use official contact information only
- If unavailable, return "null"
- No explanations
- Look on official college website or contacts page`;
  }

  // Stage 4: Admission Helpline
  admissionPrompt(collegeName) {
    return `For ${collegeName}, find ONLY admission office contact details:

Admission Helpline/Contact Person Name:
Email Address:
Phone Number:

Note: This might be called:
- Admission Office
- Admission Helpline
- Admission Cell
- Student Enquiry
- Admissions Department
- Enquiry Desk

Rules:
- Return official contact only
- If unavailable, return "null"
- No explanations
- Most current information`;
  }

  // Retry prompt for specific missing field
  retryPrompt(collegeName, field, context = '') {
    return `${collegeName} - I need to verify/find the ${field}. 

${context}

Please search the official college website and provide ONLY:
${field}:

If truly unavailable, return "null". Do not guess.`;
  }

  // Generate prompts for a college
  generatePrompts(collegeName) {
    return {
      basic: this.basicProfilePrompt(collegeName),
      principal: this.principalPrompt(collegeName),
      placement: this.placementPrompt(collegeName),
      admission: this.admissionPrompt(collegeName)
    };
  }
}
