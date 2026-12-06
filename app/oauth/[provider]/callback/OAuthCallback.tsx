'use client';

import { useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import type { AuthProviderParam, OAuthIntent } from '@/lib/constants/oauth';
import { parseState } from '@/lib/utils/oauth/parseState';
import { requestOAuthLogin } from '@/lib/utils/oauth/requestOAuthLogin';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/authStore';
import { OauthApi } from '@/lib/api/client/oauth';
import Image from 'next/image';
import StateMessage from '@/components/_common/stateMessage';

const OAUTH_ERROR_MESSAGE =
  '현재 소셜 로그인을 이용할 수 없습니다. 나중에 다시 시도해 주세요.';

export const OauthCallback = ({
  provider,
}: {
  provider: AuthProviderParam;
}) => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const hasOAuthError = searchParams.has('error');

  const queryClient = useQueryClient();
  const { reset, logout } = useAuthStore();

  const intent: OAuthIntent = useMemo(
    () => parseState(state) ?? { action: 'LOGIN' },
    [state]
  );

  useEffect(() => {
    if (hasOAuthError) {
      sessionStorage.setItem('authError', OAUTH_ERROR_MESSAGE);
      sessionStorage.removeItem('authCode');
      router.replace('/login');
      return;
    }

    if (!code) return;

    const runCallback = async () => {
      switch (intent.action) {
        case 'LOGIN': {
          await requestOAuthLogin({ code, provider, router });
          break;
        }

        case 'SIGNOUT': {
          sessionStorage.setItem('signoutCode', code);
          sessionStorage.setItem('signoutProvider', provider);
          router.replace(intent.returnTo);
          break;
        }

        case 'LINK': {
          try {
            await OauthApi.mypageSocialLink(code, provider);
            router.replace('/mypage/account');
          } catch (error) {
            sessionStorage.setItem(
              'linkError',
              error instanceof Error
                ? error.message
                : '소셜 연동에 실패했습니다.'
            );
            router.replace('/mypage/account');
          }

          break;
        }

        case 'UNLINK': {
          try {
            await OauthApi.mypageSocialUnlink(code, provider);
            sessionStorage.setItem('unlinkSuccess', 'true');
            router.replace('/login');
            logout();
          } catch (error) {
            sessionStorage.setItem(
              'linkError',
              error instanceof Error
                ? error.message
                : '소셜 연동 해제에 실패했습니다.'
            );
            router.replace('/mypage/account');
          }

          break;
        }

        case 'UNLINK_AND_SIGNOUT': {
          try {
            await OauthApi.mypageSocialUnlink(code, provider);
            router.replace('/mypage/account?signout=pending');
          } catch (error) {
            sessionStorage.setItem(
              'linkError',
              error instanceof Error
                ? error.message
                : '소셜 연동 해제에 실패했습니다.'
            );
            router.replace('/mypage/account');
          }

          break;
        }
      }
    };

    runCallback();
  }, [
    code,
    router,
    provider,
    intent,
    hasOAuthError,
    reset,
    queryClient,
    logout,
  ]);

  if (hasOAuthError) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <StateMessage
          imageSrc="/character_sad.svg"
          title={OAUTH_ERROR_MESSAGE}
          description="로그인 페이지로 이동합니다."
        />
      </div>
    );
  }

  if (
    intent.action === 'SIGNOUT' ||
    intent.action === 'UNLINK' ||
    intent.action === 'UNLINK_AND_SIGNOUT'
  ) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <Image src="/icon/loading.gif" alt="로딩 중" width={32} height={32} />
        <div>
          {provider === 'google' ? '구글' : '카카오'} 연동 해제를 위한 로그인
          시도 중 입니다.
        </div>
      </div>
    );
  } else {
    return (
      <div className="flex min-h-[calc(100vh-200px)] flex-col items-center justify-center gap-4">
        <Image src="/icon/loading.gif" alt="로딩 중" width={32} height={32} />
        <div>
          {provider === 'google' ? '구글' : '카카오'} 로그인 처리 중입니다.
        </div>
      </div>
    );
  }
};
