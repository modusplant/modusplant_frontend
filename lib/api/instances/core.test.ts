// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/types/common';
import { createApi } from './core';

function setup() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  const onUnauthorized = vi.fn(() => ({
    action: 'retry' as const,
    token: 'new-token',
  }));
  const onMemberStateDenied = vi.fn();
  const api = createApi({ baseUrl: '', onUnauthorized, onMemberStateDenied });
  return { api, fetchMock, onUnauthorized, onMemberStateDenied };
}

function response(status: number, code: string, message: string) {
  return Response.json({ status, code, message, data: null }, { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('회원 상태에 따른 접근 거부 처리', () => {
  it.each(['banned', 'inactive', 'withdrawn'])(
    '%s 응답은 훅을 한 번 호출하고 재발급이나 재시도 없이 원래 오류를 전달한다',
    async (code) => {
      const { api, fetchMock, onUnauthorized, onMemberStateDenied } = setup();
      const message = '회원 상태로 인해 접근할 수 없습니다';
      fetchMock.mockResolvedValueOnce(response(403, code, message));

      const request = api.get('/posts');
      await expect(request).rejects.toBeInstanceOf(ApiError);
      await expect(request).rejects.toMatchObject({
        status: 403,
        code,
        message,
      });
      expect(onMemberStateDenied).toHaveBeenCalledTimes(1);
      expect(onUnauthorized).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );

  it('게시글 접근 거부 시 회원 상태 훅을 호출하지 않는다', async () => {
    const { api, fetchMock, onMemberStateDenied } = setup();
    fetchMock.mockResolvedValueOnce(
      response(403, 'post_access_denied', '게시글 접근 거부')
    );

    await expect(api.get('/posts')).rejects.toMatchObject({
      status: 403,
      code: 'post_access_denied',
    });
    expect(onMemberStateDenied).not.toHaveBeenCalled();
  });

  it('인증을 생략한 요청은 회원 상태 훅을 호출하지 않는다', async () => {
    const { api, fetchMock, onMemberStateDenied } = setup();
    fetchMock.mockResolvedValueOnce(response(403, 'banned', '이용 정지'));

    await expect(api.get('/posts', { skipAuth: true })).rejects.toMatchObject({
      status: 403,
      code: 'banned',
    });
    expect(onMemberStateDenied).not.toHaveBeenCalled();
  });

  it('401 응답은 토큰을 한 번 재발급하고 한 번 재시도한다', async () => {
    const { api, fetchMock, onUnauthorized, onMemberStateDenied } = setup();
    fetchMock
      .mockResolvedValueOnce(
        response(401, 'authentication_required', '인증 필요')
      )
      .mockResolvedValueOnce(response(200, 'success', '성공'));

    await expect(api.get('/posts')).resolves.toMatchObject({ status: 200 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onMemberStateDenied).not.toHaveBeenCalled();
  });

  it('재시도 중 회원 상태로 접근이 거부되면 훅을 한 번 호출하고 원래 오류를 전달한다', async () => {
    const { api, fetchMock, onUnauthorized, onMemberStateDenied } = setup();
    fetchMock
      .mockResolvedValueOnce(
        response(401, 'authentication_required', '인증 필요')
      )
      .mockResolvedValueOnce(response(403, 'inactive', '비활성 회원'));

    const request = api.get('/posts');
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({
      status: 403,
      code: 'inactive',
      message: '비활성 회원',
    });
    expect(onMemberStateDenied).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
