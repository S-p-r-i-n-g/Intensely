import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NavigationContainer } from '@react-navigation/native';
import { fakeSupabase, TEST_USER } from '../../jest/fakeSupabase';
import ProfileMainScreen from '../screens/profile/ProfileMainScreen';
import { useAuthStore } from '../stores';
import { ThemeProvider } from '../theme';

const click = (element: HTMLElement) => act(async () => void fireEvent.click(element));
const OTHER_PHOTO = 'avatars/user-2/theirs.jpg';

beforeEach(async () => {
  fakeSupabase.tables.users = [{ id: TEST_USER.id, email: TEST_USER.email, first_name: 'Sam' }];
  fakeSupabase.files.add(`avatars/${TEST_USER.id}/one.jpg`).add(`avatars/${TEST_USER.id}/two.jpg`).add(OTHER_PHOTO);
  await useAuthStore.getState().initialize();
  await useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password);
  render(
    <ThemeProvider>
      <NavigationContainer>
        <ProfileMainScreen />
      </NavigationContainer>
    </ThemeProvider>
  );
  await click(screen.getByText('Delete Account'));
});

it('deletes nothing until it is confirmed', async () => {
  await click(screen.getByText('Keep Account'));
  expect(fakeSupabase.accountDeleted).toBe(false);
  expect(fakeSupabase.files.size).toBe(3);
  expect(useAuthStore.getState().user).not.toBeNull();
});

it('deletes the photos and the account, then signs out', async () => {
  await click(screen.getByText('Delete Permanently'));
  expect(fakeSupabase.accountDeleted).toBe(true);
  expect([...fakeSupabase.files]).toEqual([OTHER_PHOTO]);
  expect(useAuthStore.getState()).toMatchObject({ user: null, session: null, profile: null });
});

it('keeps the account when the photos cannot be deleted', async () => {
  fakeSupabase.failNext('DELETE', '/storage/v1/object/avatars', { status: 500, code: 'XX000', message: 'down' });
  await click(screen.getByText('Delete Permanently'));
  expect(screen.getByText(/could not be deleted/)).toBeTruthy();
  expect(fakeSupabase.accountDeleted).toBe(false);
  expect(useAuthStore.getState().user).not.toBeNull();
});

it('stays signed in and says so when deleting the account fails', async () => {
  fakeSupabase.failNext('POST', '/rest/v1/rpc/delete_account', { status: 500, code: 'XX000', message: 'down' });
  await click(screen.getByText('Delete Permanently'));
  expect(screen.getByText(/could not be deleted/)).toBeTruthy();
  expect(useAuthStore.getState().user).not.toBeNull();
});
