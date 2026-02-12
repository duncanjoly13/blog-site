document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('comment-form');

    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();

            const form = e.target;
            const formData = new FormData(form);
            const content = formData.get('content');

            // send data to server
            const response = await fetch(form.action, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ content: content })
            });

            if (response.ok) {
                const data = await response.json();

                // create new comment HTML
                const newWrapper = document.createElement('div');
                newWrapper.className = 'comment-wrapper';

                const deleteRoute = `/deletecomment/${data.comment.comment_id}`;
                const modifyRoute = `/modifycomment/${data.comment.comment_id}`;
                const createdAt = new Date(data.comment.created_at).toLocaleString();

                newWrapper.innerHTML = `
                        <div class="comment comment-view-mode">
                            <strong>Comment by ${data.comment.username} at ${createdAt}</strong>
                            <p class="comment-text">${data.comment.content}</p>
                            
                            <div class="actions">
                                <form method="POST" action="${deleteRoute}">
                                    <button type="submit" title="Delete Comment">
                                        <i class="fas fa-trash-alt"></i>
                                    </button>
                                </form>
                                <button class="comment-edit-btn" type="button" title="Edit Comment">
                                    <i class="fas fa-edit"></i>
                                </button>          
                            </div>
                        </div>

                        <form method="POST" class="comment-edit-mode" style="display: none;" action="${modifyRoute}">
                            <textarea class="edit-comment-content" name="content" required>${data.comment.content}</textarea>
                            <div class="actions">
                                <button type="submit" title="Save Comment Changes">
                                    <i class="fas fa-save"></i>
                                </button>
                                <button class="comment-cancel-btn" type="button">Cancel</button>
                            </div>
                        </form>
                    `;

                // add to list and clear input
                document.getElementById('comment-list').prepend(newWrapper);
                form.reset();
            } else {
                alert('Failed to post comment');
            }
        });
    } else {
        console.error('Comment form not found');
    }
})
