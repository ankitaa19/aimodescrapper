export class ResponseExtractor {
  constructor(logger) {
    this.logger = logger;
  }

  // Extract basic college information
  extractBasicInfo(response) {
    return this.extractFields(response, [
      { name: 'website', patterns: ['website', 'url', 'web', 'site'] },
      { name: 'state', patterns: ['state', 'state:'] },
      { name: 'district', patterns: ['district', 'district:'] },
      { name: 'city', patterns: ['city', 'city:'] },
      { name: 'courses_provided', patterns: ['courses', 'programs', 'offered'] }
    ]);
  }

  // Extract principal information
  extractPrincipalInfo(response) {
    return this.extractFields(response, [
      { name: 'principal_name', patterns: ['principal', 'director', 'head', 'name'] },
      { name: 'principal_email', patterns: ['email', 'mail', '@'] },
      { name: 'principal_phone', patterns: ['phone', 'contact', 'number'] }
    ]);
  }

  // Extract placement information
  extractPlacementInfo(response) {
    return this.extractFields(response, [
      { name: 'placement_coordinator_name', patterns: ['placement', 'tpo', 'officer', 'coordinator', 'name'] },
      { name: 'placement_email', patterns: ['email', 'mail', '@'] },
      { name: 'placement_phone', patterns: ['phone', 'contact', 'number'] }
    ]);
  }

  // Extract admission information
  extractAdmissionInfo(response) {
    return this.extractFields(response, [
      { name: 'admission_helpline_name', patterns: ['admission', 'helpline', 'contact', 'name'] },
      { name: 'admission_email', patterns: ['email', 'mail', '@'] },
      { name: 'admission_phone', patterns: ['phone', 'contact', 'number'] }
    ]);
  }

  extractFields(response, fieldDefs) {
    const result = {};
    const cleanedResponse = this.cleanResponse(response);
    const lines = cleanedResponse.split('\n').filter(l => l.trim());

    for (const fieldDef of fieldDefs) {
      let value = null;

      for (const line of lines) {
        const lowerLine = line.toLowerCase();
        
        // Check if line contains any of the patterns
        const hasPattern = fieldDef.patterns.some(p => lowerLine.includes(p.toLowerCase()));
        if (!hasPattern) continue;

        // Extract value after colon or space
        const parts = line.split(':');
        if (parts.length > 1) {
          value = parts.slice(1).join(':').trim();
        } else {
          // Try to find value after the pattern
          for (const pattern of fieldDef.patterns) {
            const index = lowerLine.indexOf(pattern.toLowerCase());
            if (index !== -1) {
              const afterPattern = line.substring(index + pattern.length).trim();
              if (afterPattern && !afterPattern.startsWith(':')) {
                value = afterPattern;
                break;
              }
            }
          }
        }

        if (value && value.length > 2) {
          break;
        }
      }

      result[fieldDef.name] = this.normalizeValue(value);
    }

    return result;
  }

  cleanResponse(response) {
    if (!response) return '';

    let cleaned = response
      .replace(/\r\n/g, '\n')
      // Remove markdown formatting
      .replace(/\*\*/g, '')
      .replace(/##/g, '')
      .replace(/\*/g, '')
      // Remove common AI explanations
      .replace(/here are the details/gi, '')
      .replace(/here\'s the information/gi, '')
      .replace(/according to/gi, '')
      .replace(/based on/gi, '')
      // Preserve line breaks because field extraction depends on one label per line.
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return cleaned;
  }

  normalizeValue(value) {
    if (!value) return null;
    
    const normalized = value
      .trim()
      .replace(/^[:\-\s]+/, '')
      .replace(/[:\-\s]+$/, '')
      .trim();

    // Check for "null" indicators
    if (
      !normalized ||
      normalized.toLowerCase() === 'null' ||
      normalized.toLowerCase() === 'n/a' ||
      normalized.toLowerCase() === 'not available' ||
      normalized.toLowerCase() === 'unknown' ||
      normalized === '-'
    ) {
      return null;
    }

    return normalized;
  }

  detectIncompleteResponse(data) {
    const requiredFields = ['name', 'email', 'phone'];
    const missing = [];

    for (const field of requiredFields) {
      if (!data[field]) {
        missing.push(field);
      }
    }

    return missing;
  }
}
