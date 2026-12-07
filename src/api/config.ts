// Dựa trên GIT_frontend/src/lib/api/config.ts (commit 9d5677d), giữ đồng bộ khi web đổi. Bỏ phần cấu hình tổ chức (mobile chưa dùng).
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { mergeSetting } from '@/lib/chat'
import { ApiError } from '@/lib/errors'
import { useRealtimeEvent } from '@/realtime/hooks'
import { onConnectionChange } from '@/realtime/socket'
import { request } from './client'

// config-service – team-sync mục 4.4; sự kiện Socket.IO `config` – mục 4.7

/** Cấu hình hiệu lực: khóa tổ chức, rồi khóa cá nhân ghi đè. Chưa có gì thì {}. Mặc định hệ thống do App tự có. */
export type ConfigValues = Record<string, number | boolean | string | null>

export const CONFIG_QUERY_KEY = ['config', 'me'] as const
const DETAILS_QUERY_KEY = [...CONFIG_QUERY_KEY, 'details'] as const
export type ConfigDetails = { version: number; personal: ConfigValues; organization: ConfigValues; effective: ConfigValues }

const getMyConfigDetails = () => request<ConfigDetails>({ url: '/config/me/details' })
const putMyConfig = (body: ConfigValues, expectedVersion?: number) =>
  request<ConfigValues>({ method: 'PUT', url: '/config/me', params: { expectedVersion }, data: body })

async function refreshMyConfig(qc: QueryClient, effective: ConfigValues) {
  qc.setQueryData(CONFIG_QUERY_KEY, effective)
  await qc.invalidateQueries({ queryKey: DETAILS_QUERY_KEY })
}

export function useMyConfigDetails() {
  return useQuery({
    queryKey: DETAILS_QUERY_KEY,
    queryFn: getMyConfigDetails,
  })
}

/** Người dùng đồng ý đề xuất của trợ lý: đọc bản mới nhất, gộp đúng một khóa, ghi lại (làm lại khi 409). */
export function useApplyProposal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (proposal: { setting: string; value: number | boolean }) =>
      mergeSetting(proposal, { details: getMyConfigDetails, put: putMyConfig }),
    onSuccess: (effective) => refreshMyConfig(qc, effective),
  })
}

export function useMyConfig() {
  return useQuery({
    queryKey: CONFIG_QUERY_KEY,
    queryFn: () => request<ConfigValues>({ url: '/config/me' }),
  })
}

/** PUT thay TOÀN BỘ phần cá nhân: khóa không gửi = về mặc định, {} = xóa hết. Trả cấu hình hiệu lực mới. */
export function useSaveMyConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ body, expectedVersion }: { body: ConfigValues; expectedVersion: number }) =>
      putMyConfig(body, expectedVersion),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'RESOURCE_VERSION_CONFLICT') {
        void qc.invalidateQueries({ queryKey: DETAILS_QUERY_KEY })
      }
    },
    onSuccess: (effective) => refreshMyConfig(qc, effective),
  })
}

/** Máy khác (hoặc tổ chức) vừa đổi cấu hình: server đẩy cả cấu hình hiệu lực, ghi thẳng vào cache. */
export function useConfigRealtime() {
  const qc = useQueryClient()
  // Có thể lỡ sự kiện config khi mất mạng, nên tải lại cấu hình khi kết nối lại.
  useEffect(() => onConnectionChange((connected) => {
    if (connected) void qc.invalidateQueries({ queryKey: CONFIG_QUERY_KEY })
  }), [qc])
  useRealtimeEvent<ConfigValues>('config', (cfg) => {
    if (cfg && typeof cfg === 'object') {
      qc.setQueryData(CONFIG_QUERY_KEY, cfg)
      void qc.invalidateQueries({ queryKey: DETAILS_QUERY_KEY })
    }
  })
}

