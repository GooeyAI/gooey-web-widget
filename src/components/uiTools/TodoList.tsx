import clsx from "clsx";
import { addInlineStyle } from "src/addStyles";
import IconCheck from "src/assets/SvgIcons/IconCheck";
import SpinLoader from "src/components/shared/SpinLoader";
import style from "./todoList.scss?inline";
import type { UITool, UIToolProps } from "./types";

addInlineStyle(style);

const MAX_TODOS = 20;
const MAX_TEXT_LENGTH = 200;

type TodoStatus = "pending" | "in_progress" | "completed";

interface Todo {
  content: string;
  active_form: string;
  status: TodoStatus;
}

interface TodoListInputs {
  todos: Todo[];
}

const STATUS_LABELS: Record<TodoStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
};

function isStatus(value: unknown): value is TodoStatus {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(STATUS_LABELS, value)
  );
}

function parseTodo(item: unknown): Todo | null {
  if (typeof item !== "object" || item === null) return null;
  const { content, active_form, status } = item as Record<string, unknown>;
  if (
    typeof content !== "string" ||
    typeof active_form !== "string" ||
    !isStatus(status)
  ) {
    return null;
  }
  return {
    content: content.slice(0, MAX_TEXT_LENGTH),
    active_form: active_form.slice(0, MAX_TEXT_LENGTH),
    status,
  };
}

// Runs on every render, so it must stay cheap and never throw.
function parse(inputs: unknown): TodoListInputs | null {
  if (typeof inputs !== "object" || inputs === null) return null;
  const { todos } = inputs as Record<string, unknown>;
  if (!Array.isArray(todos)) return null;
  return {
    todos: todos
      .slice(0, MAX_TODOS)
      .map(parseTodo)
      .filter((todo): todo is Todo => todo !== null),
  };
}

function TodoMarker({ status }: { status: TodoStatus }) {
  if (status === "in_progress") return <SpinLoader size={12} />;
  if (status === "completed") {
    return (
      <span className="gooey-todo-done">
        <IconCheck size={14} />
      </span>
    );
  }
  return <span className="gooey-todo-pending" />;
}

function TodoList({ inputs }: UIToolProps<TodoListInputs>) {
  const { todos } = inputs;
  if (todos.length === 0) return null;
  const doneCount = todos.filter((todo) => todo.status === "completed").length;
  return (
    <div>
      <ul className="gooey-todo-list">
        {todos.map((todo, index) => (
          <li
            // order is the only identity a todo has; the list is replaced whole
            key={index}
            className={clsx(
              "gooey-todo-item",
              `is-${todo.status.replace("_", "-")}`,
            )}
          >
            <span className="gooey-todo-marker" aria-hidden="true">
              <TodoMarker status={todo.status} />
            </span>
            <span className="gooey-todo-sr">
              {STATUS_LABELS[todo.status]}:{" "}
            </span>
            <span className="gooey-todo-text">
              {todo.status === "in_progress" ? todo.active_form : todo.content}
            </span>
          </li>
        ))}
      </ul>
      <div className="gooey-todo-footer">
        {doneCount} of {todos.length} done
      </div>
    </div>
  );
}

export const todoListTool: UITool<TodoListInputs> = {
  parse,
  Component: TodoList,
};
