/**
 * Client-side rate limiting utility
 */

interface RateLimitConfig {
  maxAttempts: number;
  windowMs: number;
}

class RateLimiter {
  private attempts: Map<string, number[]> = new Map();

  isRateLimited(key: string, config: RateLimitConfig): boolean {
    const now = Date.now();
    const attempts = this.attempts.get(key) || [];
    
    // Remove old attempts outside the window
    const validAttempts = attempts.filter(time => now - time < config.windowMs);
    
    if (validAttempts.length >= config.maxAttempts) {
      return true;
    }
    
    // Record this attempt
    validAttempts.push(now);
    
    // Clean up empty keys to prevent memory leak
    if (validAttempts.length === 0) {
      this.attempts.delete(key);
    } else {
      this.attempts.set(key, validAttempts);
    }
    
    return false;
  }

  getRemainingTime(key: string, config: RateLimitConfig): number {
    const now = Date.now();
    const attempts = this.attempts.get(key) || [];
    
    // Apply window filtering to avoid stale timestamps
    const validAttempts = attempts.filter(time => now - time < config.windowMs);
    
    if (validAttempts.length === 0) return 0;
    
    const oldestAttempt = Math.min(...validAttempts);
    const resetTime = oldestAttempt + config.windowMs;
    const remaining = Math.max(0, resetTime - now);
    
    return Math.ceil(remaining / 1000); // Return seconds
  }

  reset(key: string) {
    this.attempts.delete(key);
  }
}

export const rateLimiter = new RateLimiter();

// Common rate limit configs
export const RATE_LIMITS = {
  POST_SUBMISSION: { maxAttempts: 5, windowMs: 24 * 60 * 60 * 1000 }, // 5 per day
  SEARCH: { maxAttempts: 30, windowMs: 60 * 1000 }, // 30 per minute
  API_CALL: { maxAttempts: 100, windowMs: 60 * 1000 }, // 100 per minute
};
