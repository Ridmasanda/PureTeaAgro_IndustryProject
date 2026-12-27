import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { queryClient } from '@/services/query-client';

const expoHost = Constants.expoConfig?.hostUri?.replace(/:\d+$/, '');
const defaultApiHost =
  expoHost || (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const configuredApiBaseUrl = configuredApiUrl
  ? (/\/api$/i.test(configuredApiUrl) ? configuredApiUrl : `${configuredApiUrl}/api`)
  : `http://${defaultApiHost}:5000/api`;
const API_URL = configuredApiBaseUrl.replace(/\/+$/, '');
const AUTH_TOKEN_KEY = '@pureteaagro/auth-token';
const AUTH_USER_KEY = '@pureteaagro/auth-user';
export const authUserQueryKey = ['auth', 'user'] as const;

export type AuthRole =
  | 'administrator'
  | 'farmer'
  | 'tea-inspector'
  | 'field-officer'
  | 'factory-officer'
  | 'leaf-collector';

export type AuthUser = {
  _id: string;
  fullName: string;
  email: string;
  role: AuthRole;
  nic?: string | null;
  mobile?: string | null;
  address?: string | null;
  organization?: string | null;
  district?: string | null;
  designation?: string | null;
  employeeId?: string | null;
  vehicleNumber?: string | null;
  profilePhotoUrl?: string;
  collectorId?: string | null;
  factory?: string | null;
  assignedFactory?: string | null;
  farmerCode?: string | null;
  inspectorId?: string | null;
  approvalStatus?: 'pending' | 'approved' | 'rejected' | null;
};

export type AuthenticatedPhotoSource = {
  uri: string;
  headers: { Authorization: string };
};

export type FieldOfficerProfile = AuthUser & {
  role: 'field-officer';
  nic: string;
  mobile: string;
  address: string;
  organization: string;
  district: string;
  designation: string;
  employeeId: string;
};

export type FieldOfficerProfileUpdate = Pick<
  FieldOfficerProfile,
  | 'fullName'
  | 'nic'
  | 'mobile'
  | 'email'
  | 'address'
  | 'organization'
  | 'district'
  | 'designation'
  | 'employeeId'
>;

export type AuthResponse = {
  success: boolean;
  message: string;
  token: string;
  user: AuthUser;
};

export type AssignedFarmer = {
  id: string;
  farmerId: string;
  name: string;
  district?: string | null;
};

export type RegisterInput = {
  fullName: string;
  email: string;
  password: string;
  role: AuthRole;
  nic?: string;
  mobile?: string;
  address?: string;
  organization?: string;
  district?: string;
  designation?: string;
  inspectorId?: string;
  employeeId?: string;
  factory?: string;
  vehicleNumber?: string;
  profilePhoto?: {
    data: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  };
};

const client = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use(async (config) => {
  const path = config.url?.split('?')[0];
  if (path === '/auth/login' || path === '/auth/register') {
    config.headers.delete('Authorization');
    return config;
  }

  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  if (!token) return Promise.reject(new Error('Authentication is required. Please log in.'));
  config.headers.set('Authorization', `Bearer ${token}`);

  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      try {
        await logout();
      } finally {
        router.replace('/login');
      }
    }

    return Promise.reject(error);
  },
);

function getApiErrorMessage(error: unknown, fallback: string): Error {
  if (axios.isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return new Error(error.response.data.message);
  }

  if (error instanceof Error) return error;
  return new Error(fallback);
}

const connectionErrorMessage = `Unable to connect to the backend at ${API_URL}. Check that the API server is running and reachable from this device.`;

export async function login(email: string, password: string): Promise<AuthResponse> {
  try {
    const response = await client.post<AuthResponse>('/auth/login', {
      email,
      password,
    });

    await AsyncStorage.multiSet([
      [AUTH_TOKEN_KEY, response.data.token],
      [AUTH_USER_KEY, JSON.stringify(response.data.user)],
    ]);
    queryClient.clear();
    queryClient.setQueryData(authUserQueryKey, response.data.user);

    return response.data;
  } catch (error) {
    throw getApiErrorMessage(
      error,
      connectionErrorMessage,
    );
  }
}

export async function getCurrentUser(): Promise<AuthUser> {
  try {
    const response = await client.get<{ success: boolean; user: AuthUser }>('/auth/me');
    await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(response.data.user));
    return response.data.user;
  } catch (error) {
    throw getApiErrorMessage(error, 'Unable to load your profile. Please try again.');
  }
}

export async function getAssignedFarmers(): Promise<AssignedFarmer[]> {
  try {
    const response = await client.get<{
      success: boolean;
      farmers: AssignedFarmer[];
    }>('/collectors/me/assigned-farmers');

    return response.data.farmers;
  } catch (error) {
    throw getApiErrorMessage(error, 'Unable to load your assigned farmers. Please try again.');
  }
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  try {
    const response = await client.post<AuthResponse>('/auth/register', input);

    if (
      response.data.user.role === 'tea-inspector'
      && response.data.user.approvalStatus !== 'approved'
    ) {
      await logout();
    } else {
      await AsyncStorage.multiSet([
        [AUTH_TOKEN_KEY, response.data.token],
        [AUTH_USER_KEY, JSON.stringify(response.data.user)],
      ]);
      queryClient.setQueryData(authUserQueryKey, response.data.user);
    }

    return response.data;
  } catch (error) {
    throw getApiErrorMessage(
      error,
      connectionErrorMessage,
    );
  }
}

export async function getFieldOfficerProfile(): Promise<FieldOfficerProfile> {
  try {
    const response = await client.get<{ success: boolean; profile: FieldOfficerProfile }>(
      '/field-officers/me',
    );
    return response.data.profile;
  } catch (error) {
    throw getApiErrorMessage(error, 'Unable to load your field officer profile.');
  }
}

export async function updateFieldOfficerProfile(
  profile: FieldOfficerProfileUpdate,
): Promise<FieldOfficerProfile> {
  try {
    const response = await client.patch<{ success: boolean; profile: FieldOfficerProfile }>(
      '/field-officers/me',
      profile,
    );
    await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(response.data.profile));
    return response.data.profile;
  } catch (error) {
    throw getApiErrorMessage(error, 'Unable to update your field officer profile.');
  }
}

export async function getStoredUser(): Promise<AuthUser | null> {
  const user = await AsyncStorage.getItem(AUTH_USER_KEY);
  return user ? (JSON.parse(user) as AuthUser) : null;
}

export async function getProfilePhotoSource(
  profilePhotoUrl?: string,
  userId?: string,
): Promise<AuthenticatedPhotoSource | null> {
  const photoPath = profilePhotoUrl ?? (userId ? `/auth/profile-photo/${userId}` : undefined);
  if (!photoPath) {
    return null;
  }

  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  if (!token) {
    return null;
  }

  return {
    uri: `${API_URL.replace(/\/+$/, '')}${photoPath}`,
    headers: { Authorization: `Bearer ${token}` },
  };
}

export async function logout(): Promise<void> {
  await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, AUTH_USER_KEY]);
  queryClient.clear();
}

export { client as authClient, getApiErrorMessage };