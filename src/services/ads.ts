import { Platform } from 'react-native';

// Web: AdSense表示広告を15秒表示してボーナス付与
// Native: react-native-google-mobile-ads に差し替え予定（eas build 必要）
const AD_DURATION = Platform.OS === 'web' ? 15 : 5;

export async function showRewardedAd(
  onCountdown?: (remaining: number) => void
): Promise<boolean> {
  return new Promise((resolve) => {
    let count = AD_DURATION;
    onCountdown?.(count);
    const timer = setInterval(() => {
      count--;
      onCountdown?.(count);
      if (count <= 0) {
        clearInterval(timer);
        resolve(true);
      }
    }, 1000);
  });
}
