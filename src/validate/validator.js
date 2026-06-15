export class Validator {
  constructor(logger) {
    this.logger = logger;
  }

  validateAndScore(collegeData) {
    const scores = {
      website: this.validateWebsite(collegeData.website),
      state: collegeData.state ? 15 : 0,
      district: collegeData.district ? 10 : 0,
      city: collegeData.city ? 10 : 0,
      courses: collegeData.courses_provided ? 10 : 0,
      principal: this.validatePrincipal(collegeData),
      placement: this.validatePlacement(collegeData),
      admission: this.validateAdmission(collegeData)
    };

    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
    const maxScore = 100;
    const confidence = Math.min(Math.round((totalScore / maxScore) * 100), 100);

    return {
      confidence,
      scores,
      isComplete: confidence >= 70,
      warnings: this.generateWarnings(collegeData, scores)
    };
  }

  validateWebsite(url) {
    if (!url) return 0;
    
    const score = 30;
    
    // Deduct if suspicious
    if (url.includes('google.com') || url.includes('facebook.com')) {
      this.logger.warn('Suspicious website URL', { url });
      return 5; // Low confidence
    }

    if (!url.includes('http')) {
      return 20; // Likely incomplete URL
    }

    return score;
  }

  validatePrincipal(data) {
    let score = 0;
    const { principal_name, principal_email, principal_phone } = data;

    if (principal_name) score += 10;
    if (principal_email && this.isValidEmail(principal_email)) score += 10;
    if (principal_phone && this.isValidIndianPhone(principal_phone)) score += 10;

    return score;
  }

  validatePlacement(data) {
    let score = 0;
    const { placement_coordinator_name, placement_email, placement_phone } = data;

    if (placement_coordinator_name) score += 8;
    if (placement_email && this.isValidEmail(placement_email)) score += 8;
    if (placement_phone && this.isValidIndianPhone(placement_phone)) score += 8;

    return score;
  }

  validateAdmission(data) {
    let score = 0;
    const { admission_helpline_name, admission_email, admission_phone } = data;

    if (admission_helpline_name) score += 8;
    if (admission_email && this.isValidEmail(admission_email)) score += 8;
    if (admission_phone && this.isValidIndianPhone(admission_phone)) score += 8;

    return score;
  }

  isValidEmail(email) {
    if (!email) return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  isValidIndianPhone(phone) {
    if (!phone) return false;
    // Remove all non-digits
    const digits = phone.replace(/\D/g, '');
    // Indian phone numbers are 10 digits, or 12 with +91
    return digits.length === 10 || digits.length === 12;
  }

  generateWarnings(data, scores) {
    const warnings = [];

    if (!data.college_name) {
      warnings.push('Missing college name');
    }

    if (scores.website < 15) {
      warnings.push('Website validation failed');
    }

    if (!data.state) {
      warnings.push('State information missing');
    }

    if (scores.principal < 15) {
      warnings.push('Principal information incomplete or invalid');
    }

    if (scores.placement < 15) {
      warnings.push('Placement information incomplete or invalid - may need retry');
    }

    if (scores.admission < 15) {
      warnings.push('Admission information incomplete or invalid');
    }

    return warnings;
  }

  shouldRetry(data, scores) {
    // Retry if placement information is missing
    if (!data.placement_email && !data.placement_phone) {
      return 'placement';
    }

    // Retry if principal information is missing
    if (!data.principal_email && !data.principal_phone) {
      return 'principal';
    }

    // Retry if admission information is missing
    if (!data.admission_email && !data.admission_phone) {
      return 'admission';
    }

    return null;
  }
}
