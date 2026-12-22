import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import ReplyThread from '@/components/ReplyThread';
import api from '@/lib/api';
import type { Post } from '@/types/post';

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
    defaults: {
      baseURL: '',
      headers: { common: {} },
    },
  },
}));

jest.mock('@/hooks/useReadingSettings', () => ({
  useReadingSettings: () => ({ readingView: false }),
}));

jest.mock('@/lib/postCapture', () => ({
  sanitizeFilename: jest.fn((value: string) => value),
  extensionFromUrl: jest.fn(),
  downloadMedia: jest.fn(),
  capturePostScreenshot: jest.fn().mockResolvedValue(undefined),
}));

const mockedApi = api as jest.Mocked<typeof api>;

const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const makeReply = (overrides: Partial<Post> = {}): Post => ({
  id: 100,
  text: 'This is a reply',
  username: 'replier',
  likes: 1,
  laughs: 0,
  reposts: 0,
  shares: 0,
  saves: 0,
  unix_timestamp: 1700000000,
  ...overrides,
});

const defaultProps = {
  parentId: 1,
  token: 'test-token',
  openReplies: { 1: true } as Record<number, boolean>,
  repliesByPost: {} as Record<number, Post[]>,
  onToggleReplies: jest.fn(),
  onFetchReplies: jest.fn().mockResolvedValue(undefined),
  onToggleLike: jest.fn(),
  onToggleLaugh: jest.fn(),
  onRepost: jest.fn(),
  onShare: jest.fn(),
  onToggleSave: jest.fn().mockResolvedValue(true),
  onMarkSlop: jest.fn(),
  onReport: jest.fn(),
  onQuote: jest.fn(),
};

function renderSingleReply(
  overrides: Partial<React.ComponentProps<typeof ReplyThread>> = {},
) {
  return render(
    <ReplyThread
      {...defaultProps}
      repliesByPost={{ 1: [makeReply()] }}
      {...overrides}
    />,
  );
}

function replyToolbar() {
  return within(screen.getByRole('group', { name: 'post actions' }));
}

function nestedComposer() {
  const input = screen.getByPlaceholderText('Reply to this reply...');
  const form = input.closest('form');

  if (!form) throw new Error('Nested reply input has no form');

  return {
    input,
    submit: within(form).getByRole('button', { name: 'Reply' }),
  };
}

describe('ReplyThread', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null when replies for parentId are not open', () => {
    const { container } = render(
      <ReplyThread {...defaultProps} openReplies={{}} />
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders "No replies yet." when empty', () => {
    render(<ReplyThread {...defaultProps} />);
    expect(screen.getByText('No replies yet.')).toBeInTheDocument();
  });

  it('renders reply input at depth 0 when token exists', () => {
    render(<ReplyThread {...defaultProps} />);
    expect(screen.getByPlaceholderText('Write a reply...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reply' })).toBeInTheDocument();
  });

  it('does not render reply input when no token', () => {
    render(<ReplyThread {...defaultProps} token={null} />);
    expect(screen.queryByPlaceholderText('Write a reply...')).not.toBeInTheDocument();
  });

  it('renders replies when provided', () => {
    const replies = [
      makeReply({ id: 100, text: 'First reply', username: 'bob' }),
      makeReply({ id: 101, text: 'Second reply', username: 'charlie' }),
    ];
    render(
      <ReplyThread
        {...defaultProps}
        repliesByPost={{ 1: replies }}
      />
    );
    expect(screen.getByText('First reply')).toBeInTheDocument();
    expect(screen.getByText('Second reply')).toBeInTheDocument();
    expect(screen.getByText('@bob', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('@charlie')).toBeInTheDocument();
  });

  it('sends reply via API', async () => {
    const user = userEvent.setup();
    mockedApi.post.mockResolvedValueOnce({ data: {} });

    render(<ReplyThread {...defaultProps} />);

    await user.type(screen.getByPlaceholderText('Write a reply...'), 'My reply text');
    await user.click(screen.getByRole('button', { name: 'Reply' }));

    await waitFor(() => {
      expect(mockedApi.post).toHaveBeenCalledWith(
        '/posts/add',
        expect.any(FormData)
      );
      expect(defaultProps.onFetchReplies).toHaveBeenCalledWith(1);
    });
  });

  it('does not send empty reply', () => {
    render(<ReplyThread {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    expect(mockedApi.post).not.toHaveBeenCalled();
  });

  it('sends signed-out readers to login when they ask to reply', async () => {
    const user = userEvent.setup();

    renderSingleReply({
      token: null,
      openReplies: { 1: true, 100: true },
    });

    await user.click(replyToolbar().getByRole('button', { name: 'reply' }));

    expect(mockPush).toHaveBeenCalledWith('/login');
    expect(screen.queryByPlaceholderText('Write a reply...')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Reply to this reply...')).not.toBeInTheDocument();
    expect(mockedApi.post).not.toHaveBeenCalled();
  });

  it('handles API error when sending reply gracefully', async () => {
    const user = userEvent.setup();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('Network error');
    mockedApi.post.mockRejectedValueOnce(error);

    try {
      render(<ReplyThread {...defaultProps} />);

      const input = screen.getByPlaceholderText('Write a reply...');
      await user.type(input, 'Will fail');
      await user.click(screen.getByRole('button', { name: 'Reply' }));

      expect(await screen.findByRole('alert'))
        .toHaveTextContent("Couldn't send your reply. Please try again.");
      expect(consoleSpy).toHaveBeenCalledWith('Error sending reply:', error);
      expect(input).toHaveValue('Will fail');
      expect(input).toBeEnabled();
      expect(defaultProps.onFetchReplies).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it('shows "View replies" button for each reply', () => {
    const replies = [makeReply({ id: 100 })];
    render(
      <ReplyThread
        {...defaultProps}
        repliesByPost={{ 1: replies }}
      />
    );
    expect(screen.getByText('View replies')).toBeInTheDocument();
  });

  it('shows "Hide replies" when reply thread is open', () => {
    const replies = [makeReply({ id: 100 })];
    render(
      <ReplyThread
        {...defaultProps}
        openReplies={{ 1: true, 100: true }}
        repliesByPost={{ 1: replies }}
      />
    );
    expect(screen.getByText('Hide replies')).toBeInTheDocument();
  });

  it('calls onToggleReplies when view/hide replies is clicked', () => {
    const replies = [makeReply({ id: 100 })];
    render(
      <ReplyThread
        {...defaultProps}
        repliesByPost={{ 1: replies }}
      />
    );
    fireEvent.click(screen.getByText('View replies'));
    expect(defaultProps.onToggleReplies).toHaveBeenCalledWith(100);
  });

  it('shows the compact toolbar immediately and toggles more actions', async () => {
    const user = userEvent.setup();
    renderSingleReply();

    const toolbar = replyToolbar();

    expect(toolbar.getByRole('button', { name: 'react' })).toBeVisible();
    expect(toolbar.getByRole('button', { name: 'reply' })).toBeVisible();
    expect(toolbar.getByRole('button', { name: 'save' })).toBeVisible();
    expect(toolbar.getByRole('button', { name: 'save' }))
      .toHaveTextContent(/^save$/);

    const more = toolbar.getByRole('button', { name: 'more' });

    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'more actions' }))
      .not.toBeInTheDocument();
    expect(screen.queryByText(/show interactions/i)).not.toBeInTheDocument();

    await user.click(more);

    expect(more).toHaveAttribute('aria-expanded', 'true');

    const menu = within(screen.getByRole('group', { name: 'more actions' }));
    expect(menu.getByRole('button', { name: 'Like' })).toBeVisible();
    expect(menu.getByRole('button', { name: 'Laugh' }))
      .toHaveTextContent(/^laugh$/);

    await user.click(more);

    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'more actions' }))
      .not.toBeInTheDocument();
    expect(toolbar.getByRole('button', { name: 'reply' })).toBeVisible();
  });

  it('saves for later without a page-level save callback', async () => {
    const user = userEvent.setup();
    mockedApi.put.mockResolvedValueOnce({
      data: { saved: true, later: true, return_after: 123 },
    });

    renderSingleReply();

    await user.click(replyToolbar().getByRole('button', { name: 'save' }));
    await user.click(screen.getByRole('button', { name: /save for later/ }));

    expect(mockedApi.put).toHaveBeenCalledTimes(1);
    expect(mockedApi.put).toHaveBeenCalledWith('/posts/save/100/later');
    expect(defaultProps.onToggleSave).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(replyToolbar().getByRole('button', { name: 'saved' }))
        .toBeEnabled();
    });

    const saved = replyToolbar().getByRole('button', { name: 'saved' });
    expect(saved).toHaveAttribute('data-selected', 'true');
    expect(within(saved).getByText('1')).toBeVisible();

    await user.click(saved);
    expect(screen.getByRole('button', { name: /unsave/ })).toBeVisible();
  });

  it('updates plain saves and unsaves without a parent rerender', async () => {
    const user = userEvent.setup();
    const onToggleSave = jest.fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    renderSingleReply({ onToggleSave });

    await user.click(replyToolbar().getByRole('button', { name: 'save' }));
    await user.click(screen.getByRole('button', {
      name: 'save just your private list',
    }));

    await waitFor(() => {
      expect(replyToolbar().getByRole('button', { name: 'saved' }))
        .toBeEnabled();
    });

    expect(onToggleSave).toHaveBeenNthCalledWith(1, 100);

    await user.click(replyToolbar().getByRole('button', { name: 'saved' }));
    await user.click(screen.getByRole('button', { name: /unsave/ }));

    await waitFor(() => {
      expect(replyToolbar().getByRole('button', { name: 'save' }))
        .toBeEnabled();
    });

    expect(onToggleSave).toHaveBeenNthCalledWith(2, 100);
    expect(onToggleSave).toHaveBeenCalledTimes(2);
    expect(mockedApi.put).not.toHaveBeenCalled();
    expect(replyToolbar().getByRole('button', { name: 'save' }))
      .toHaveTextContent(/^save$/);
  });

  it('rolls back a failed save for later', async () => {
    const user = userEvent.setup();
    mockedApi.put.mockRejectedValueOnce(new Error('offline'));

    renderSingleReply();

    await user.click(replyToolbar().getByRole('button', { name: 'save' }));
    await user.click(screen.getByRole('button', { name: /save for later/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('try again');
    expect(replyToolbar().getByRole('button', { name: 'save' }))
      .toHaveAttribute('data-selected', 'false');
    expect(replyToolbar().getByRole('button', { name: 'save' }))
      .toHaveTextContent(/^save$/);
    expect(screen.getByRole('button', { name: /save for later/ })).toBeEnabled();
    expect(defaultProps.onToggleSave).not.toHaveBeenCalled();
  });

  it('restores a saved reply and its count when unsave fails', async () => {
    const user = userEvent.setup();
    const onToggleSave = jest.fn().mockRejectedValueOnce(new Error('offline'));

    renderSingleReply({
      onToggleSave,
      repliesByPost: {
        1: [makeReply({ saved_by_me: true, saves: 3 })],
      },
    });

    await user.click(replyToolbar().getByRole('button', { name: 'saved' }));
    await user.click(screen.getByRole('button', { name: /unsave/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('try again');
    expect(onToggleSave).toHaveBeenCalledWith(100);

    const saved = replyToolbar().getByRole('button', { name: 'saved' });
    expect(saved).toHaveAttribute('data-selected', 'true');
    expect(within(saved).getByText('3')).toBeVisible();
    expect(saved).toBeEnabled();
    expect(screen.getByRole('button', { name: /unsave/ })).toBeEnabled();
  });

  it('renders nested replies recursively', () => {
    const parentReply = makeReply({ id: 100, text: 'Parent reply', username: 'bob' });
    const childReply = makeReply({ id: 200, text: 'Child reply', username: 'eve' });

    render(
      <ReplyThread
        {...defaultProps}
        openReplies={{ 1: true, 100: true }}
        repliesByPost={{ 1: [parentReply], 100: [childReply] }}
      />
    );

    expect(screen.getByText('Parent reply')).toBeInTheDocument();
    expect(screen.getByText('Child reply')).toBeInTheDocument();
    expect(screen.getByText('@bob', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('@eve')).toBeInTheDocument();
  });

  it('shows the nested reply input once the reader asks for it', async () => {
    const user = userEvent.setup();

    renderSingleReply({
      openReplies: { 1: true, 100: true },
    });

    expect(screen.queryByPlaceholderText('Reply to this reply...'))
      .not.toBeInTheDocument();

    await user.click(replyToolbar().getByRole('button', { name: 'reply' }));

    const { input, submit } = nestedComposer();

    expect(input).toBeVisible();
    expect(submit).toBeEnabled();
    expect(screen.getByPlaceholderText('Write a reply...')).toBeVisible();
    expect(defaultProps.onToggleReplies).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByPlaceholderText('Reply to this reply...'))
      .not.toBeInTheDocument();
    expect(replyToolbar().getByRole('button', { name: 'reply' })).toBeVisible();
  });

  it('sends nested reply via API', async () => {
    const user = userEvent.setup();
    mockedApi.post.mockResolvedValueOnce({ data: {} });

    renderSingleReply({
      openReplies: { 1: true, 100: true },
    });

    await user.click(replyToolbar().getByRole('button', { name: 'reply' }));

    const { input, submit } = nestedComposer();

    await user.type(input, 'Nested reply');
    await user.click(submit);

    await waitFor(() => {
      expect(mockedApi.post).toHaveBeenCalledTimes(1);
      expect(mockedApi.post).toHaveBeenCalledWith(
        '/posts/add',
        expect.any(FormData),
      );
      expect(defaultProps.onFetchReplies).toHaveBeenCalledWith(100);
    });

    const sent = mockedApi.post.mock.calls[0][1] as FormData;

    expect(sent.get('text')).toBe('Nested reply');
    expect(sent.get('parent_post_id')).toBe('100');
    expect(sent.get('is_reply')).toBe('true');
    expect(sent.get('is_draft')).toBe('false');
    expect(sent.get('post_metadata')).toBe('{}');

    await waitFor(() => {
      expect(screen.queryByPlaceholderText('Reply to this reply...'))
        .not.toBeInTheDocument();
    });

    expect(screen.getByPlaceholderText('Write a reply...')).toHaveValue('');
    expect(defaultProps.onToggleReplies).not.toHaveBeenCalled();
  });

  it('handles reply API error gracefully', async () => {
    const user = userEvent.setup();
    const error = new Error('Network error');
    mockedApi.post.mockRejectedValueOnce(error);

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      renderSingleReply();

      await user.click(replyToolbar().getByRole('button', { name: 'reply' }));

      const { input, submit } = nestedComposer();

      await user.type(input, 'Will fail');
      await user.click(submit);

      expect(await screen.findByRole('alert'))
        .toHaveTextContent("Couldn't send your reply. Please try again.");

      expect(mockedApi.post).toHaveBeenCalledWith(
        '/posts/add',
        expect.any(FormData),
      );

      const sent = mockedApi.post.mock.calls[0][1] as FormData;
      expect(sent.get('parent_post_id')).toBe('100');
      expect(sent.get('text')).toBe('Will fail');

      expect(consoleSpy).toHaveBeenCalledWith('Error sending reply:', error);
      expect(input).toHaveValue('Will fail');
      expect(input).toBeEnabled();
      expect(submit).toBeEnabled();
      expect(defaultProps.onFetchReplies).not.toHaveBeenCalled();
      expect(defaultProps.onToggleReplies).not.toHaveBeenCalled();

      mockedApi.post.mockResolvedValueOnce({ data: {} });

      await user.click(submit);

      await waitFor(() => {
        expect(defaultProps.onFetchReplies).toHaveBeenCalledWith(100);
        expect(defaultProps.onToggleReplies).toHaveBeenCalledWith(100);
        expect(screen.queryByPlaceholderText('Reply to this reply...'))
          .not.toBeInTheDocument();
      });

      expect(mockedApi.post).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});

describe('ReplyThread reply extras', () => {
  const reply = makeReply({
    id: 8,
    parent_post_id: 7,
    username: 'Jo',
    text: 'The East Branch did that.',
  });

  function setup(replies: Post[] = []) {
    const onFetchReplies = jest.fn().mockResolvedValue(undefined);
    const onToggleReplies = jest.fn();

    render(
      <ReplyThread
        {...defaultProps}
        parentId={7}
        parentUsername="RiverBend"
        openReplies={{ 7: true }}
        repliesByPost={{ 7: replies }}
        onFetchReplies={onFetchReplies}
        onToggleReplies={onToggleReplies}
      />,
    );

    return { onFetchReplies, onToggleReplies };
  }

  function button(name: string) {
    return screen.getByRole('button', { name });
  }

  function writeReply() {
    fireEvent.change(screen.getByRole('textbox', {
      name: 'Write a reply...',
    }), {
      target: { value: 'One Sunday a month.' },
    });
  }

  function addSource() {
    fireEvent.click(button('link, quote or tag'));
    fireEvent.click(button('pushing back'));
    fireEvent.click(button('add link'));

    fireEvent.change(screen.getByRole('textbox', {
      name: 'source link',
    }), {
      target: { value: 'https://library.example.org/East' },
    });

    fireEvent.click(button('attach'));
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockedApi.post.mockReset();
    mockedApi.post.mockResolvedValue({ data: {} });
  });

  it('sends link and intent in FormData and resets after success', async () => {
    const { onFetchReplies } = setup();

    writeReply();
    addSource();
    fireEvent.click(button('Reply'));

    await waitFor(() => expect(onFetchReplies).toHaveBeenCalledWith(7));

    const [path, data] = mockedApi.post.mock.calls[0];
    const body = data as FormData;

    expect(path).toBe('/posts/add');
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('text')).toBe('One Sunday a month.');
    expect(body.get('parent_post_id')).toBe('7');
    expect(body.get('is_reply')).toBe('true');
    expect(body.get('reply_intent')).toBe('pushing_back');
    expect(body.get('source_url')).toBe('https://library.example.org/East');
    expect(body.has('source_quote')).toBe(false);

    expect(screen.getByRole('textbox', {
      name: 'Write a reply...',
    })).toHaveValue('');

    expect(button('link, quote or tag')).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    fireEvent.click(button('link, quote or tag'));

    expect(button('pushing back')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: 'remove' })).toBeNull();
  });

  it('omits all extras for a plain reply', async () => {
    const { onFetchReplies } = setup();

    writeReply();
    fireEvent.click(button('Reply'));

    await waitFor(() => expect(onFetchReplies).toHaveBeenCalled());

    const body = mockedApi.post.mock.calls[0][1] as FormData;

    for (const field of ['source_url', 'source_quote', 'reply_intent']) {
      expect(body.has(field)).toBe(false);
    }
  });

  it('keeps the draft and displays server detail on failure', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    mockedApi.post.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { detail: 'invalid source link' },
      },
    });

    try {
      const { onFetchReplies } = setup();

      writeReply();
      addSource();
      fireEvent.click(button('Reply'));

      expect(await screen.findByRole('alert'))
        .toHaveTextContent('invalid source link');

      expect(screen.getByRole('textbox', {
        name: 'Write a reply...',
      })).toHaveValue('One Sunday a month.');

      expect(button('remove')).toBeInTheDocument();
      expect(button('pushing back')).toHaveAttribute('aria-pressed', 'true');
      expect(onFetchReplies).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it('supports pasted quotes for a root post without parent text', async () => {
    const { onFetchReplies } = setup();

    writeReply();
    fireEvent.click(button('link, quote or tag'));
    fireEvent.click(button('quote post'));

    fireEvent.change(screen.getByRole('textbox', {
      name: 'paste a passage from the post',
    }), {
      target: { value: 'Sunday Staffing' },
    });

    fireEvent.click(button('attach'));
    fireEvent.click(button('Reply'));

    await waitFor(() => expect(onFetchReplies).toHaveBeenCalledWith(7));

    const body = mockedApi.post.mock.calls[0][1] as FormData;

    expect(body.get('source_quote')).toBe('Sunday Staffing');
    expect(body.has('source_url')).toBe(false);
  });

  it('uses the immediate parent for nested replies and quotes', async () => {
    const { onFetchReplies, onToggleReplies } = setup([reply]);

    fireEvent.click(replyToolbar().getByRole('button', { name: 'reply' }));

    const { input, submit } = nestedComposer();
    const form = input.closest('form');

    if (!form) throw new Error('Nested reply input has no form');

    const composer = within(form);

    expect(input).toHaveAccessibleName('Reply to this reply...');

    fireEvent.change(input, {
      target: { value: 'Which branch?' },
    });

    fireEvent.click(composer.getByRole('button', { name: 'link, quote or tag' }));
    fireEvent.click(composer.getByRole('button', { name: 'asking' }));
    fireEvent.click(composer.getByRole('button', { name: 'quote post' }));

    expect(composer.getByRole('textbox', {
      name: 'select a passage from the post',
    })).toHaveValue(reply.text);

    fireEvent.change(composer.getByRole('textbox', {
      name: 'or paste the exact passage',
    }), {
      target: { value: 'East Branch' },
    });

    fireEvent.click(composer.getByRole('button', { name: 'attach' }));
    fireEvent.click(submit);

    await waitFor(() => expect(onToggleReplies).toHaveBeenCalledWith(8));

    const body = mockedApi.post.mock.calls[0][1] as FormData;

    expect(body.get('parent_post_id')).toBe('8');
    expect(body.get('source_quote')).toBe('East Branch');
    expect(body.get('reply_intent')).toBe('asking');
    expect(body.has('source_url')).toBe(false);
    expect(onFetchReplies).toHaveBeenCalledWith(8);
  });

  it('renders the intent with history and a source below the reply', () => {
    setup([{
      ...reply,
      reply_intent: 'pushing_back',
      reply_source: {
        kind: 'link',
        domain: 'library.example.org',
        url: 'https://library.example.org/East',
      },
    }]);

    const article = within(screen.getByRole('article'));
    const intent = article.getByText('pushing back');
    const text = article.getByText(reply.text);

    expect(intent).toBeVisible();
    expect(intent.compareDocumentPosition(text)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const source = article.getByRole('link', {
      name: /library\.example\.org/,
    });

    expect(source).toHaveAttribute('href', 'https://library.example.org/East');
    expect(text.compareDocumentPosition(source)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders quote attribution for the immediate parent', () => {
    setup([{
      ...reply,
      reply_source: { kind: 'quote', text: 'We Need Staff' },
    }]);

    expect(screen.getByText('“We Need Staff”')).toHaveClass('keep-case');
    expect(screen.getByText('RiverBend')).toHaveClass('keep-case');
    expect(screen.getByText(/from the post/)).toBeInTheDocument();
  });

  it('keeps source content inside the warning cover', () => {
    setup([{
      ...reply,
      content_warning: 'sensitive',
      reply_source: { kind: 'quote', text: 'Private Passage' },
    }]);

    expect(screen.getByText(/sensitive/i)).toBeInTheDocument();
    expect(screen.queryByText(reply.text)).toBeNull();
    expect(screen.queryByText(/Private Passage/)).toBeNull();

    fireEvent.click(replyToolbar().getByRole('button', { name: 'reply' }));

    const { input } = nestedComposer();
    const form = input.closest('form');

    if (!form) throw new Error('Nested reply input has no form');

    const composer = within(form);

    fireEvent.click(composer.getByRole('button', { name: 'link, quote or tag' }));
    fireEvent.click(composer.getByRole('button', { name: 'quote post' }));

    expect(composer.queryByRole('textbox', {
      name: 'select a passage from the post',
    })).toBeNull();

    expect(composer.getByRole('textbox', {
      name: 'paste a passage from the post',
    })).toBeInTheDocument();

    expect(screen.queryByText(reply.text)).toBeNull();
    expect(screen.queryByText(/Private Passage/)).toBeNull();
  });
});
