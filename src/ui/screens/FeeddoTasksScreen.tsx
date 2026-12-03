import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Modal,
  Switch,
  SafeAreaView,
  RefreshControl,
  Alert,
} from 'react-native';
import { Task } from '../../models/Task';
import { FeeddoTheme } from '../../theme/FeeddoTheme';
import { FeeddoIcon } from '../components/FeeddoIcon';
import { TaskCard } from '../components/TaskCard';
import { TaskDetailsSheet } from '../components/TaskDetailsSheet';
import { FeeddoInternal } from '../../FeeddoClient';

const PAGE_LIMIT = 10;

interface FeeddoTasksScreenProps {
  theme: FeeddoTheme;
  isActive?: boolean;
  initialTaskId?: string;
  onBack: () => void;
  onOpenNewPost: () => void;
  onOpenConversation?: (conversationId: string) => void;
}

export const FeeddoTasksScreen: React.FC<FeeddoTasksScreenProps> = ({
  theme,
  isActive = true,
  initialTaskId,
  onBack,
  onOpenNewPost,
  onOpenConversation,
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'feature' | 'bug'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [deepLinkTaskId, setDeepLinkTaskId] = useState<string | undefined>(initialTaskId);

  // Filters (applied vs draft in bottom sheet, matching Flutter)
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'upvotes' | 'time'>('upvotes');
  const [showCreatedByMeOnly, setShowCreatedByMeOnly] = useState<boolean>(false);
  const [draftSortBy, setDraftSortBy] = useState<'upvotes' | 'time'>('upvotes');
  const [draftCreatedByMeOnly, setDraftCreatedByMeOnly] = useState<boolean>(false);

  // Pagination & concurrency guards
  const pageRef = useRef<number>(1);
  const hasMoreRef = useRef<boolean>(true);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const votingTaskIdsRef = useRef<Set<string>>(new Set());
  const wasActive = useRef<boolean>(isActive);

  useEffect(() => {
    setDeepLinkTaskId(initialTaskId);
  }, [initialTaskId]);

  useEffect(() => {
    loadTasks({
      refresh: true,
      tab: activeTab,
      sort: sortBy,
      createdByMeOnly: showCreatedByMeOnly,
    });
  }, [activeTab]);

  useEffect(() => {
    if (isActive && !wasActive.current) {
      loadTasks({
        refresh: true,
        tab: activeTab,
        sort: sortBy,
        createdByMeOnly: showCreatedByMeOnly,
      });
    }
    wasActive.current = isActive;
  }, [isActive]);

  const loadTasks = async (opts: {
    refresh?: boolean;
    pullToRefresh?: boolean;
    tab?: 'all' | 'feature' | 'bug';
    sort?: 'upvotes' | 'time';
    createdByMeOnly?: boolean;
  } = {}) => {
    const refresh = opts.refresh ?? false;
    const pullToRefresh = opts.pullToRefresh ?? false;
    const tab = opts.tab ?? activeTab;
    const sort = opts.sort ?? sortBy;
    const createdByMeOnly = opts.createdByMeOnly ?? showCreatedByMeOnly;

    if (refresh) {
      pageRef.current = 1;
      hasMoreRef.current = true;
      setHasMore(true);
      setError(null);
      if (pullToRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
        setTasks([]);
      }
    } else {
      if (isLoading || isLoadingMore || !hasMoreRef.current) return;
      setIsLoadingMore(true);
    }

    try {
      await FeeddoInternal.instance.ensureUserInitialized();
      const targetPage = pageRef.current;
      const newTasks = await FeeddoInternal.instance.apiService.getTasks({
        userId: FeeddoInternal.instance.userId ?? undefined,
        type: tab === 'all' ? undefined : tab,
        sortBy: sort,
        page: targetPage,
        limit: PAGE_LIMIT,
        createdByMe: createdByMeOnly ? true : undefined,
      });

      setTasks((prev) => (refresh ? newTasks : [...prev, ...newTasks]));
      const more = newTasks.length >= PAGE_LIMIT;
      hasMoreRef.current = more;
      setHasMore(more);
      if (more) {
        pageRef.current = targetPage + 1;
      }
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (refresh) {
        setError(msg);
      } else {
        Alert.alert('Error', `Failed to load more tasks: ${msg}`);
      }
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
      setIsRefreshing(false);
    }
  };

  const openFilterModal = () => {
    setDraftSortBy(sortBy);
    setDraftCreatedByMeOnly(showCreatedByMeOnly);
    setShowFilterModal(true);
  };

  const applyFilterChanges = () => {
    setSortBy(draftSortBy);
    setShowCreatedByMeOnly(draftCreatedByMeOnly);
    setShowFilterModal(false);
    loadTasks({
      refresh: true,
      tab: activeTab,
      sort: draftSortBy,
      createdByMeOnly: draftCreatedByMeOnly,
    });
  };

  const handleVote = async (task: Task, voteType: 'up' | 'remove') => {
    if (votingTaskIdsRef.current.has(task.id)) return;
    votingTaskIdsRef.current.add(task.id);

    const oldMyVote = task.myVote;
    let newUpvoteCount = task.upvoteCount;
    let newMyVote: 'up' | null = null;

    if (voteType === 'remove') {
      if (oldMyVote === 'up') newUpvoteCount -= 1;
      else if (oldMyVote === 'down') newUpvoteCount += 1;
      newMyVote = null;
    } else if (voteType === 'up') {
      if (oldMyVote === 'down') newUpvoteCount += 2;
      else if (oldMyVote !== 'up') newUpvoteCount += 1;
      newMyVote = 'up';
    }

    const updatedTask: Task = {
      ...task,
      upvoteCount: newUpvoteCount,
      myVote: newMyVote,
    };

    setTasks((prev) => prev.map((t) => (t.id === task.id ? updatedTask : t)));

    try {
      const res = await FeeddoInternal.instance.voteTask(
        task.id,
        voteType === 'remove' ? 'none' : 'up'
      );
      if (res.upvoteCount !== undefined) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id
              ? { ...t, upvoteCount: res.upvoteCount!, myVote: newMyVote }
              : t
          )
        );
      }
    } catch (e: any) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      Alert.alert('Error', `Failed to vote: ${e?.message || e}`);
    } finally {
      votingTaskIdsRef.current.delete(task.id);
    }
  };

  const onPrimaryColor = theme.isDark ? '#000000' : '#FFFFFF';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* AppBar (centered title matching Flutter) */}
      <View
        style={[
          styles.appBar,
          {
            backgroundColor: theme.colors.appBarBackground,
          },
        ]}
      >
        <TouchableOpacity activeOpacity={0.8} onPress={onBack} style={styles.backButton}>
          <FeeddoIcon name="arrow_back" size={20} color={theme.colors.iconColor} />
        </TouchableOpacity>

        <Text style={[styles.appBarTitle, { color: theme.colors.textPrimary }]}>
          Community Board
        </Text>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={openFilterModal}
          style={styles.filterButton}
        >
          <FeeddoIcon name="tune" size={20} color={theme.colors.iconColor} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View
        style={[
          styles.tabsRow,
          {
            backgroundColor: theme.colors.appBarBackground,
            borderBottomColor: 'transparent',
          },
        ]}
      >
        {(['all', 'feature', 'bug'] as const).map((tab) => {
          const isActiveTab = activeTab === tab;
          const label = tab === 'all' ? 'All' : tab === 'feature' ? 'Features' : 'Bugs';
          return (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.8}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabItem,
                isActiveTab && { borderBottomColor: theme.colors.primary, borderBottomWidth: 3 },
              ]}
            >
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isActiveTab ? theme.colors.primary : theme.colors.textSecondary,
                    fontWeight: isActiveTab ? '700' : '500',
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error && tasks.length === 0 ? (
        <View style={styles.centerContainer}>
          <FeeddoIcon name="error" size={48} color={theme.colors.error} />
          <Text style={[styles.errorTitle, { color: theme.colors.textPrimary }]}>
            Something went wrong
          </Text>
          <Text style={[styles.errorSubtitle, { color: theme.colors.textSecondary }]}>
            {error}
          </Text>
          <TouchableOpacity
            onPress={() => loadTasks({ refresh: true })}
            style={[styles.retryBtn, { backgroundColor: theme.colors.primary }]}
          >
            <Text style={[styles.retryBtnText, { color: onPrimaryColor }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : tasks.length === 0 ? (
        <View style={styles.centerContainer}>
          <FeeddoIcon name="inbox" size={64} color={`${theme.colors.textSecondary}80`} />
          <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
            No posts found
          </Text>
          <Text style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}>
            Be the first to create one!
          </Text>
        </View>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadTasks({ refresh: true, pullToRefresh: true })}
              tintColor={theme.colors.primary}
            />
          }
          onEndReached={() => {
            if (hasMore && !isLoadingMore && !isLoading) {
              loadTasks({ refresh: false });
            }
          }}
          onEndReachedThreshold={0.25}
          ListFooterComponent={
            hasMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              theme={theme}
              onVote={(type) => handleVote(item, type)}
              onTap={() => setSelectedTask(item)}
            />
          )}
        />
      )}

      {/* Extended FAB: + New Post */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onOpenNewPost}
        style={[
          styles.extendedFab,
          {
            backgroundColor: theme.colors.primary,
            shadowColor: theme.colors.primary,
          },
        ]}
      >
        <FeeddoIcon name="add" size={20} color={onPrimaryColor} />
        <Text style={[styles.extendedFabText, { color: onPrimaryColor }]}>
          New Post
        </Text>
      </TouchableOpacity>

      {/* Task Details Sheet */}
      <TaskDetailsSheet
        visible={Boolean(selectedTask || deepLinkTaskId)}
        task={selectedTask ?? undefined}
        taskId={selectedTask ? undefined : deepLinkTaskId}
        onClose={() => {
          setSelectedTask(null);
          setDeepLinkTaskId(undefined);
        }}
        onOpenConversation={onOpenConversation}
        onTaskUpdated={(updated) => {
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        }}
        theme={theme}
      />

      {/* Filter Bottom Sheet Modal */}
      <Modal visible={showFilterModal} transparent animationType="slide">
        <View style={styles.filterBackdrop}>
          <TouchableOpacity
            style={styles.filterBackdropTouch}
            activeOpacity={1}
            onPress={() => setShowFilterModal(false)}
          />

          <View style={[styles.filterSheet, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.filterSheetTitle, { color: theme.colors.textPrimary }]}>
              Sort & Filter
            </Text>

            <Text style={[styles.filterLabel, { color: theme.colors.textPrimary }]}>
              Sort By
            </Text>
            <View style={styles.chipsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setDraftSortBy('time')}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor:
                      draftSortBy === 'time'
                        ? theme.colors.primary
                        : theme.colors.background,
                    borderColor:
                      draftSortBy === 'time'
                        ? theme.colors.primary
                        : theme.colors.border,
                  },
                ]}
              >
                {draftSortBy === 'time' && (
                  <View style={{ marginRight: 6 }}>
                    <FeeddoIcon name="check" size={14} color={theme.colors.background} />
                  </View>
                )}
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color:
                        draftSortBy === 'time'
                          ? theme.colors.background
                          : theme.colors.textPrimary,
                      fontWeight: draftSortBy === 'time' ? '700' : '400',
                    },
                  ]}
                >
                  Newest First
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setDraftSortBy('upvotes')}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor:
                      draftSortBy === 'upvotes'
                        ? theme.colors.primary
                        : theme.colors.background,
                    borderColor:
                      draftSortBy === 'upvotes'
                        ? theme.colors.primary
                        : theme.colors.border,
                  },
                ]}
              >
                {draftSortBy === 'upvotes' && (
                  <View style={{ marginRight: 6 }}>
                    <FeeddoIcon name="check" size={14} color={theme.colors.background} />
                  </View>
                )}
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color:
                        draftSortBy === 'upvotes'
                          ? theme.colors.background
                          : theme.colors.textPrimary,
                      fontWeight: draftSortBy === 'upvotes' ? '700' : '400',
                    },
                  ]}
                >
                  Most Upvoted
                </Text>
              </TouchableOpacity>
            </View>

            {/* My tasks switch */}
            <View style={styles.switchRow}>
              <Text style={[styles.filterLabel, { color: theme.colors.textPrimary, marginBottom: 0 }]}>
                Show created by me only
              </Text>
              <Switch
                value={draftCreatedByMeOnly}
                onValueChange={setDraftCreatedByMeOnly}
                thumbColor={theme.colors.primary}
              />
            </View>

            {/* Apply button */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={applyFilterChanges}
              style={[styles.applyButton, { backgroundColor: theme.colors.primary }]}
            >
              <Text style={[styles.applyButtonText, { color: onPrimaryColor }]}>
                Apply Changes
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: {
    padding: 6,
    width: 36,
  },
  appBarTitle: {
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  filterButton: {
    padding: 6,
    width: 36,
    alignItems: 'flex-end',
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 0,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 14,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 16,
  },
  errorSubtitle: {
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    marginTop: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    paddingBottom: 90,
  },
  footerLoader: {
    padding: 16,
    alignItems: 'center',
  },
  extendedFab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 24,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  extendedFabText: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  filterBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  filterBackdropTouch: {
    flex: 1,
  },
  filterSheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 24,
  },
  filterSheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 24,
  },
  filterLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 24,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 12,
  },
  filterChipText: {
    fontSize: 13,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  applyButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  applyButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
