import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { AppStackParamList } from '../../navigation/types';
import { exercisesApi, favoritesApi } from '../../api';
import type { Exercise } from '../../types/api';
import { showAlert } from '../../utils/alert';
import { useTheme } from '../../theme';
import { colors, spacing, borderRadius } from '../../tokens';
import { HeartIcon } from 'react-native-heroicons/outline';
import { HeartIcon as HeartIconSolid } from 'react-native-heroicons/solid';
import { FilterChip } from '../../components/exercises';
import { Text } from '../../components/ui';
import {
  BODY_AREAS,
  BodyArea,
  filterExercises,
  PRACTICAL_FILTERS,
  PracticalFilter,
} from '../../utils/exerciseFilters';

type NavigationProp = NativeStackNavigationProp<AppStackParamList, 'ExerciseSelection'>;
type RoutePropType = RouteProp<AppStackParamList, 'ExerciseSelection'>;

const toggle = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

const ExerciseSelectionScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RoutePropType>();
  const { theme } = useTheme();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(route.params?.selectedIds || []);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [bodyAreas, setBodyAreas] = useState<BodyArea[]>([]);
  const [practical, setPractical] = useState<PracticalFilter[]>([]);

  const filteredExercises = useMemo(
    () =>
      filterExercises(exercises, {
        search: searchQuery,
        bodyAreas,
        practical,
        favoriteIds: showFavoritesOnly ? favoriteIds : null,
      }),
    [exercises, searchQuery, bodyAreas, practical, showFavoritesOnly, favoriteIds]
  );

  useEffect(() => {
    loadExercises();
  }, []);

  const loadExercises = async () => {
    try {
      setIsLoading(true);
      setExercises(await exercisesApi.getAll());

      // Load favorites (non-critical)
      try {
        setFavoriteIds(new Set(await favoritesApi.getExerciseIds()));
      } catch {
        setFavoriteIds(new Set());
      }
    } catch (error: unknown) {
      console.error('Failed to load exercises:', error);
      showAlert('Error', 'Could not load exercises. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setBodyAreas([]);
    setPractical([]);
    setShowFavoritesOnly(false);
  };

  const toggleExercise = (exerciseId: string) => {
    if (selectedIds.includes(exerciseId)) {
      setSelectedIds(selectedIds.filter((id) => id !== exerciseId));
    } else {
      setSelectedIds([...selectedIds, exerciseId]);
    }
  };

  const confirmSelection = () => {
    if (selectedIds.length === 0) {
      showAlert('No Exercises', 'Please select at least one exercise.');
      return;
    }

    // Return to the builder that opened this screen. navigate() would open a second one.
    navigation.popTo('NewWorkout', {
      workoutId: route.params?.workoutId,
      selectedExerciseIds: selectedIds,
      circuitIndex: route.params?.circuitIndex ?? 0,
      workoutName: route.params?.workoutName,
      circuits: route.params?.circuits,
      setsPerCircuit: route.params?.setsPerCircuit,
      workInterval: route.params?.workInterval,
      restInterval: route.params?.restInterval,
      warmUp: route.params?.warmUp,
      coolDown: route.params?.coolDown,
      isSynced: route.params?.isSynced,
      exercisesJson: route.params?.exercisesJson,
    });
  };

  const renderExerciseCard = ({ item }: { item: Exercise }) => {
    const isSelected = selectedIds.includes(item.id);
    const description = item.description?.trim();

    return (
      <TouchableOpacity
        style={[
          styles.exerciseCard,
          { backgroundColor: theme.background.secondary, borderColor: theme.border.strong },
          isSelected && {
            backgroundColor: theme.background.elevated,
            borderColor: theme.interactive.selected,
            borderWidth: 2,
          },
        ]}
        onPress={() => toggleExercise(item.id)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected }}
      >
        <View style={styles.cardContent}>
          <View style={styles.exerciseInfo}>
            <Text style={[styles.exerciseName, { color: theme.text.primary }]}>{item.name}</Text>
            {!!description && (
              <Text variant="bodySmall" color="secondary" numberOfLines={3} style={styles.description}>
                {description}
              </Text>
            )}
            {item.primaryMuscles.length > 0 && (
              <View style={styles.muscleGroupsContainer}>
                {item.primaryMuscles.slice(0, 3).map((muscle) => (
                  <View key={muscle} style={[styles.muscleTag, { backgroundColor: theme.background.tertiary }]}>
                    <Text style={[styles.muscleTagText, { color: theme.text.secondary }]}>{muscle}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={[
            styles.checkbox,
            isSelected
              ? { borderColor: theme.interactive.selected, backgroundColor: theme.interactive.selected }
              : { borderColor: theme.border.strong, backgroundColor: theme.border.medium },
          ]}>
            {isSelected && <Text style={[styles.checkmark, { color: theme.interactive.onSelected }]}>✓</Text>}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background.primary }]}>
        <ActivityIndicator size="large" color={theme.interactive.text} />
        <Text style={[styles.loadingText, { color: theme.text.secondary }]}>Loading exercises...</Text>
      </View>
    );
  }

  const favoritesCount = favoriteIds.size;

  return (
    <View style={[styles.container, { backgroundColor: theme.background.primary }]}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[styles.searchInput, { backgroundColor: theme.background.elevated, borderColor: theme.border.medium, color: theme.text.primary }]}
          placeholder="Search exercises..."
          placeholderTextColor={theme.text.tertiary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Quick filters: body area, then what to leave out */}
      <View style={styles.quickFilters}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filterRow}
        >
          {BODY_AREAS.map(({ key, label }) => (
            <FilterChip
              key={key}
              label={label}
              active={bodyAreas.includes(key)}
              onPress={() => setBodyAreas(toggle(bodyAreas, key))}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filterRow}
        >
          {PRACTICAL_FILTERS.map(({ key, label }) => (
            <FilterChip
              key={key}
              label={label}
              active={practical.includes(key)}
              onPress={() => setPractical(toggle(practical, key))}
            />
          ))}
          <FilterChip
            label={`Favorites${favoritesCount > 0 ? ` (${favoritesCount})` : ''}`}
            active={showFavoritesOnly}
            onPress={() => setShowFavoritesOnly(!showFavoritesOnly)}
            icon={showFavoritesOnly
              ? <HeartIconSolid size={16} color={theme.interactive.onSelected} />
              : <HeartIcon size={16} color={theme.text.secondary} />
            }
          />
        </ScrollView>
      </View>

      {/* Results count */}
      <View style={styles.resultsRow}>
        <Text style={[styles.resultsText, { color: theme.text.secondary }]}>
          {filteredExercises.length} exercise{filteredExercises.length !== 1 ? 's' : ''}
        </Text>
      </View>

      {/* Selection Count */}
      <View style={styles.selectionHeader}>
        <Text style={[styles.selectionText, { color: theme.text.secondary }]}>
          {selectedIds.length} exercise{selectedIds.length !== 1 ? 's' : ''} selected
        </Text>
        {selectedIds.length > 0 && (
          <TouchableOpacity onPress={() => setSelectedIds([])}>
            <Text style={[styles.clearText, { color: theme.interactive.text }]}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Exercises List */}
      <FlatList
        data={filteredExercises}
        renderItem={renderExerciseCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {showFavoritesOnly && favoritesCount === 0 ? (
              <>
                <HeartIcon size={48} color={theme.text.tertiary} />
                <Text style={[styles.emptyTitle, { color: theme.text.primary }]}>No Favorites Yet</Text>
                <Text style={[styles.emptyText, { color: theme.text.secondary }]}>
                  Add favorites from the Exercise Library.
                </Text>
              </>
            ) : (
              <>
                <Text style={[styles.emptyText, { color: theme.text.secondary }]}>No exercises found</Text>
                <TouchableOpacity style={styles.clearFilters} onPress={clearFilters} accessibilityRole="button">
                  <Text style={[styles.clearText, { color: theme.interactive.text }]}>Clear Filters</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        }
      />

      {/* Confirm Button */}
      <View style={[styles.footer, { backgroundColor: theme.background.primary, borderTopColor: theme.border.medium }]}>
        <TouchableOpacity style={styles.confirmButton} onPress={confirmSelection}>
          <Text style={styles.confirmButtonText}>
            Confirm Selection ({selectedIds.length})
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing[4],
    fontSize: 16,
  },
  searchContainer: {
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[4],
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    fontSize: 16,
  },
  quickFilters: {
    gap: spacing[2],
    paddingBottom: spacing[3],
  },
  filterRow: {
    paddingHorizontal: spacing[5],
    gap: spacing[2],
  },
  clearFilters: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
  },
  resultsRow: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  resultsText: {
    fontSize: 13,
  },
  selectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  selectionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  clearText: {
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: spacing[5],
    paddingBottom: 100,
  },
  exerciseCard: {
    borderRadius: borderRadius.md,
    padding: spacing[4],
    marginBottom: spacing[3],
    borderWidth: 2,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseInfo: {
    flex: 1,
    marginRight: spacing[3],
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: spacing[1],
  },
  description: {
    marginBottom: spacing[2],
  },
  muscleGroupsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[1] + 2,
  },
  muscleTag: {
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: borderRadius.sm,
  },
  muscleTagText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  emptyContainer: {
    paddingVertical: spacing[16],
    alignItems: 'center',
    paddingHorizontal: spacing[8],
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: spacing[3],
    marginBottom: spacing[2],
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    padding: spacing[5],
  },
  confirmButton: {
    backgroundColor: colors.primary[500],
    paddingVertical: spacing[4],
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
});

export default ExerciseSelectionScreen;
