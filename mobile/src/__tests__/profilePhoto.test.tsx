import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NavigationContainer } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fakeSupabase, TEST_USER } from '../../jest/fakeSupabase';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import { useAuthStore } from '../stores';
import { ThemeProvider } from '../theme';
import { clampOffset, getCropRect } from '../utils/photo';

jest.mock('expo-image-picker');
// jsdom can't draw pictures
jest.mock('../utils/photo', () => ({
  ...jest.requireActual('../utils/photo'),
  preparePhoto: async () => ({ uri: 'blob:preview', base64: 'AAEC' }),
}));

const pickPhoto = (size: { width: number; height: number }) =>
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'blob:picked', ...size }],
  });

const click = (element: HTMLElement) => act(async () => void fireEvent.click(element));
const addPhoto = async (button: string) => {
  await click(screen.getByLabelText(button));
  if (button === 'Change photo') await click(screen.getByText('Choose Photo'));
  await click(screen.getByText('Use Photo'));
};
const savedPath = () => fakeSupabase.rows('users')[0].avatar_url;

beforeEach(async () => {
  fakeSupabase.tables.users = [{ id: TEST_USER.id, email: TEST_USER.email, first_name: 'Sam', avatar_url: null }];
  pickPhoto({ width: 400, height: 300 });
  await useAuthStore.getState().initialize();
  await useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password);
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <ThemeProvider>
        <NavigationContainer>
          <EditProfileScreen />
        </NavigationContainer>
      </ThemeProvider>
    </SafeAreaProvider>
  );
  await act(async () => {});
});

it('adds, replaces and removes the photo, leaving no old files behind', async () => {
  expect(screen.queryByTestId('avatar-photo')).toBeNull();
  await addPhoto('Add photo');
  const first = savedPath();
  expect(first).toMatch(new RegExp(`^${TEST_USER.id}/.+\\.jpg$`));
  expect([...fakeSupabase.files]).toEqual([`avatars/${first}`]);
  expect(screen.getByTestId('avatar-photo')).toBeTruthy();

  await addPhoto('Change photo');
  expect(savedPath()).not.toBe(first);
  expect([...fakeSupabase.files]).toEqual([`avatars/${savedPath()}`]);

  await click(screen.getByLabelText('Change photo'));
  await click(screen.getByText('Remove Photo'));
  expect(savedPath()).toBeNull();
  expect(fakeSupabase.files.size).toBe(0);
  expect(screen.queryByTestId('avatar-photo')).toBeNull();
});

it('keeps the old photo and says so when saving fails', async () => {
  await addPhoto('Add photo');
  const first = savedPath();
  fakeSupabase.failNext('PATCH', '/rest/v1/users', { status: 500, code: 'XX000', message: 'down' });
  await addPhoto('Change photo');
  expect(screen.getByText(/Could not save your photo/)).toBeTruthy();
  expect(savedPath()).toBe(first);
  expect([...fakeSupabase.files]).toEqual([`avatars/${first}`]);
});

it('keeps a name that is being typed when the photo changes', async () => {
  const input = screen.getByPlaceholderText('Enter your first name');
  fireEvent.change(input, { target: { value: 'Samantha' } });
  await addPhoto('Add photo');
  expect((input as HTMLInputElement).value).toBe('Samantha');
});

it('explains when the browser cannot open the photo', async () => {
  pickPhoto({ width: 0, height: 0 });
  await click(screen.getByLabelText('Add photo'));
  expect(screen.getByText(/could not be opened/)).toBeTruthy();
});

it('crops what is inside the frame', () => {
  const photo = { width: 400, height: 200 };
  // At zoom 1 the photo is 200x100 in a 100 frame, so it can move 50 sideways
  expect(getCropRect({ x: 0, y: 0 }, photo, 100, 1)).toEqual({ originX: 100, originY: 0, width: 200, height: 200 });
  expect(clampOffset({ x: 80, y: 9 }, photo, 100, 1)).toEqual({ x: 50, y: 0 });
  expect(getCropRect({ x: 50, y: 0 }, photo, 100, 1).originX).toBe(0);
  expect(getCropRect({ x: 0, y: 0 }, photo, 100, 2)).toEqual({ originX: 150, originY: 50, width: 100, height: 100 });
});
