import { describe, expect, it } from 'vitest';
import { iosDevice } from './install';

describe('iosDevice', () => {
  it('reconoce iPhone y iPad, también el iPad que se presenta como Mac', () => {
    expect(iosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe('iphone');
    expect(iosDevice('Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X)', 5)).toBe('ipad');
    expect(iosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ipad');
  });

  it('no confunde un Mac ni un Android con iOS', () => {
    expect(iosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBeNull();
    expect(iosDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5)).toBeNull();
  });
});
